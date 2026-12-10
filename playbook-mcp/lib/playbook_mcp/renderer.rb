# frozen_string_literal: true

require "erb"

module PlaybookMcp
  class Renderer
    # LibreChat measures iframe height before Highcharts hydrates. Reserve this
    # height on the mount node + options.chart.height so auto-resize is correct.
    DEFAULT_CHART_HEIGHT_PX = 400
    # chart.height/width size the mount and the iframe (the resize script reports
    # scroll height to the host), so they get real bounds, not the nested 1e15 cap.
    CHART_SIZE_PX = (1..2_000)
    # Highcharts reads "NN%" relative to chart width; any other string as pixels.
    CHART_SIZE_PERCENT = /\A(\d{1,3}(?:\.\d+)?)%\z/
    CHART_SIZE_MAX_PERCENT = 200
    UI_ACTION_ATTR = /\s+data-pb-mcp-ui-action\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i

    # Notes for the caller about changes made while rendering (e.g. icon substitutions).
    attr_reader :notices

    def initialize(validator: Validator.new)
      @validator = validator
      @notices = []
      @controller = ApplicationController.new
      @controller.request = ActionDispatch::Request.empty
      @controller.set_response!(ActionDispatch::Response.new)
      @view = @controller.view_context
      @view.extend(Playbook::PbKitHelper) unless @view.class.included_modules.include?(Playbook::PbKitHelper)
    end

    def render_kit(kit:, props: {}, children: nil, wrap_document: true, ui_action: nil)
      props_hash, nested_action = UiAction.take_from_props(props)
      props_hash, children = lift_nested_children(props_hash, children)
      resolved_action = nil
      if Document.charts_kit?(kit)
        raw = ui_action.nil? ? nested_action : ui_action
        resolved_action = UiAction.resolve(raw)
      end

      result = @validator.validate_kit!(kit: kit, props: props_hash, children: children)
      raise ValidationError, result.errors.join("; ") unless result.ok?

      require_chart_mount!(kit) if Document.charts_kit?(kit)

      safe_props = prepare_props(kit, props_hash)
      kit_props = Props.to_kit_props(safe_props)
      fragment = render_fragment(kit.to_s, kit_props, children, ui_action: resolved_action)
      return fragment unless wrap_document

      Document.new(
        body_html: fragment,
        charts: Document.charts_kit?(kit),
        title: "Playbook · #{kit}"
      ).to_html
    rescue ValidationError, RenderError
      raise
    rescue => e
      raise RenderError, "Failed to render kit '#{kit}': #{e.class}: #{e.message}"
    end

    def render_layout(items:, wrap_document: true, ui_action: nil)
      normalized = Array(items).map { |item| normalize_layout_item(item) }
      result = @validator.validate_layout!(items: normalized)
      raise ValidationError, result.errors.join("; ") unless result.ok?

      charts = false
      include_rails = false
      fragments = normalized.map do |item|
        kit = item["kit"].to_s
        chart_kit = Document.charts_kit?(kit)
        charts ||= chart_kit
        include_rails ||= !chart_kit
        require_chart_mount!(kit) if chart_kit
        resolved_action = if chart_kit
                            raw = item["uiAction"].nil? ? ui_action : item["uiAction"]
                            UiAction.resolve(raw)
                          end
        render_fragment(kit, Props.to_kit_props(prepare_props(kit, item["props"])), item["children"], ui_action: resolved_action)
      end

      body = fragments.join("\n")
      return body unless wrap_document

      Document.new(
        body_html: body,
        charts: charts,
        include_rails: include_rails,
        title: "Playbook · layout"
      ).to_html
    rescue ValidationError, RenderError
      raise
    rescue => e
      raise RenderError, "Failed to render layout: #{e.class}: #{e.message}"
    end

  private

    def normalize_layout_item(item)
      item = Props.deep_stringify_keys(item || {})
      props_hash, nested_action = UiAction.take_from_props(item["props"] || {})
      props_hash, children = lift_nested_children(props_hash, item["children"])
      item_action = nested_action
      item_action = UiAction.pick(item) if item.key?("uiAction") || item.key?("ui_action")
      {
        "kit" => item["kit"],
        "props" => props_hash,
        "children" => children,
        "uiAction" => item_action,
      }
    end

    # Agents often nest HTML children under props; composition kits expect a sibling field.
    # A blank sibling (agents often send children: "") must not discard nested HTML.
    def lift_nested_children(props, children)
      hash = Props.deep_stringify_keys(props || {})
      nested = hash.delete("children")
      [hash, children.to_s.strip.empty? ? nested : children]
    end

    def require_chart_mount!(kit)
      return if ChartPeers.available?

      # render_chart uses this same path, so retrying with it cannot help the caller.
      raise RenderError,
            "Chart kit '#{kit}' is unavailable: this server is missing its Highcharts mount " \
            "(playbook-charts.js), so no chart tool can render it. Show the data without a chart " \
            "(for example a table). Operators: run bin/vendor_chart_peers and redeploy."
    end

    def prepare_props(kit, props)
      hash = Props.deep_stringify_keys(props || {})
      hash.delete("uiAction")
      hash.delete("ui_action")
      # Map colloquial / FA icon names onto @powerhome/playbook-icons ids so we
      # never emit empty Font Awesome <i> fallbacks inside MCP documents.
      hash = IconResolver.apply(hash, @notices)
      return hash unless Document.charts_kit?(kit)

      hash = ChartOptionsSanitizer.sanitize_props(hash)
      # Kit strict mode: Highcharts gets an allowlist of presentation/data keys only.
      hash["sanitizeOptions"] = true
      apply_chart_height_defaults!(hash)
      hash
    end

    def apply_chart_height_defaults!(hash)
      options = hash["options"]
      options = {} unless options.is_a?(Hash)
      chart = options["chart"]
      chart = {} unless chart.is_a?(Hash)
      chart["height"] = DEFAULT_CHART_HEIGHT_PX unless chart.key?("height")
      %w[height width].each { |dim| validate_chart_size!(dim, chart[dim]) }
      options["chart"] = chart
      hash["options"] = options
      hash
    end

    def validate_chart_size!(dim, value)
      return if value.nil?
      return if value.is_a?(Numeric) && value.finite? && CHART_SIZE_PX.cover?(value)
      return if value.is_a?(String) && (match = value.match(CHART_SIZE_PERCENT)) && match[1].to_f.between?(1, CHART_SIZE_MAX_PERCENT)

      raise ValidationError,
            "options.chart.#{dim} must be #{CHART_SIZE_PX.min}-#{CHART_SIZE_PX.max} (pixels) " \
            "or a percentage up to #{CHART_SIZE_MAX_PERCENT}%"
    end

    def render_fragment(kit, kit_props, children, ui_action: nil)
      html = if children.present?
               raise ValidationError, "Kit '#{kit}' does not allow HTML children" unless HtmlSanitizer.children_allowed?(kit)

               safe_html = HtmlSanitizer.sanitize(children)
               @view.pb_rails(kit, props: kit_props) { safe_html.html_safe }
             else
               @view.pb_rails(kit, props: kit_props)
             end

      # Only the server's resolved uiAction may reach a chart's click handler.
      html = html.to_s.gsub(UI_ACTION_ATTR, "")
      return html unless Document.charts_kit?(kit)

      html = reserve_chart_mount_height(html, kit_props)
      attach_ui_action_attr(html, ui_action)
    end

    # nil (clicks disabled) stamps {"type":"none"} so no ancestor's action applies.
    def attach_ui_action_attr(html, ui_action)
      encoded = ERB::Util.html_escape(UiAction.attribute_json(ui_action))
      html.sub(/(<div\b(?=[^>]*\bdata-pb-react-component=)[^>]*)(>)/) do
        %(#{Regexp.last_match(1)} data-pb-mcp-ui-action="#{encoded}"#{Regexp.last_match(2)})
      end
    end

    def reserve_chart_mount_height(html, kit_props)
      size = chart_mount_size(kit_props)
      html.sub(/(<div\b(?=[^>]*\bdata-pb-react-component=)[^>]*)(>)/) do
        open_tag = Regexp.last_match(1)
        close = Regexp.last_match(2)
        if open_tag.match?(/\bstyle\s*=/)
          open_tag.sub(/\bstyle=(['"])(.*?)\1/) do
            quote = Regexp.last_match(1)
            existing = Regexp.last_match(2).to_s
            merged = if css_declares_height?(existing)
                       existing
                     else
                       "#{existing};#{size};width:100%"
                     end
            %(style=#{quote}#{merged}#{quote})
          end + close
        else
          %(#{open_tag} style="#{size};width:100%"#{close})
        end
      end
    end

    # "height:" only. include?("height") also matches line-height, min-height, max-height.
    def css_declares_height?(style)
      style.match?(/(?<![\w-])height\s*:/i)
    end

    # CSS that reserves the mount's height before Highcharts hydrates. A "NN%"
    # chart.height is relative to chart width, so it becomes an aspect ratio.
    def chart_mount_size(kit_props)
      options = kit_props[:options] || kit_props["options"] || {}
      chart = options["chart"] || options[:chart] || {}
      raw = chart["height"] || chart[:height] || DEFAULT_CHART_HEIGHT_PX
      return "height:#{raw.round}px" if raw.is_a?(Numeric)

      percent = raw.to_s.match(CHART_SIZE_PERCENT)
      percent ? "aspect-ratio:100 / #{percent[1]}" : "height:#{DEFAULT_CHART_HEIGHT_PX}px"
    end
  end
end
