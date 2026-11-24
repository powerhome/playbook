# frozen_string_literal: true

module Playground
  class JsxChildrenRenderer
    # Keep in sync with COMPONENT_KITS in jsxChildrenToRails.ts.
    COMPONENT_KITS = {
      "Caption" => "caption",
      "Body" => "body",
      "Button" => "button",
      "Title" => "title",
      "Badge" => "badge",
      "Icon" => "icon",
      "FlexItem" => "flex/flex_item",
      "Card" => "card",
      "Image" => "image",
      "Currency" => "currency",
      "TitleDetail" => "title_detail",
      "BreadCrumbItem" => "bread_crumbs/bread_crumb_item",
      "Layout.Side" => "layout/sidebar",
      "Layout.Body" => "layout/body",
      "Layout.Header" => "layout/header",
      "Layout.Footer" => "layout/footer",
      "Layout.Item" => "layout/item",
      "ListItem" => "list/item",
      "Nav" => "nav",
      "NavItem" => "nav/item",
      "Table.Head" => "table/table_head",
      "Table.Body" => "table/table_body",
      "Table.Row" => "table/table_row",
      "Table.Header" => "table/table_header",
      "Table.Cell" => "table/table_cell",
      "Timeline.Item" => "timeline/item",
    }.freeze

    # React prop name => Rails prop name, per Rails kit (after snake_case).
    # A nil target drops the prop. Keep in sync with RAILS_PROP_RENAMES in jsxChildrenToRails.ts.
    RAILS_PROP_RENAMES = {
      "bread_crumbs/bread_crumb_item" => { href: :link, component: nil },
      "table/table_head" => { header_style: nil },
      "table/table_row" => { header_style: nil },
      "table/table_header" => { col_span: :colspan },
      "table/table_cell" => { col_span: :colspan },
    }.freeze

    TAG_NAME = "[A-Z][A-Za-z0-9]*(?:\\.[A-Z][A-Za-z0-9]*)*"
    SELF_CLOSING_TAG = %r{\A<(#{TAG_NAME})(\s[^>]*)?\s*/>}m
    OPEN_TAG = /\A<(#{TAG_NAME})(\s[^>]*)?>/m
    ISO_DATE_PREFIX = /\A(\d{4}-\d{2}-\d{2})(?:T[\d:.]+(?:Z|[+-]\d{2}:?\d{2})?)?\z/

    CAPTION_FALLBACK_CLASS = "pb_caption_kit_md"

    def initialize(view_context:, depth: 0)
      @view_context = view_context
      @depth = depth
    end

    def render(children)
      return nil if children.blank?
      return nil unless jsx_children?(children)

      Playground::PreviewLimits.validate_children_depth!(@depth)

      segments = parse_segments(children.to_s.strip)
      return nil if segments.empty?

      TrustedHtml.safe_join(segments.filter_map { |segment| render_segment(segment) })
    end

    def jsx_children?(children)
      children.to_s.match?(/<[A-Z][A-Za-z0-9]*/)
    end

    def self.extract_jsx_text(content)
      text = content.to_s.strip
      return Regexp.last_match(1) if text =~ /\A\{'([^']*)'\}\z/
      return Regexp.last_match(1) if text =~ /\A\{"([^"]*)"\}\z/

      text
    end

  private

    def parse_segments(children)
      segments = []
      remaining = children

      until remaining.blank?
        remaining = remaining.lstrip

        if (match = remaining.match(SELF_CLOSING_TAG))
          segments << { type: :self_closing, name: match[1], attrs: match[2].to_s }
          remaining = remaining[match[0].length..]
          next
        end

        if (block = match_block(remaining))
          segments << block[:segment]
          remaining = remaining[block[:consumed]..]
          next
        end

        if (match = remaining.match(/\A\{'([^']*)'\}/))
          segments << { type: :text, content: match[1] }
          remaining = remaining[match[0].length..]
          next
        end

        if (match = remaining.match(/\A\{"([^"]*)"\}/))
          segments << { type: :text, content: match[1] }
          remaining = remaining[match[0].length..]
          next
        end

        if (match = remaining.match(/\A([^\n<]+)/))
          text = match[1].strip
          segments << { type: :text, content: text } if text.present?
          remaining = remaining[match[0].length..]
          next
        end

        break
      end

      segments
    end

    # Matches <Name ...>...</Name>, counting nested <Name> tags so a Nav inside a
    # NavItem (or a Card inside a Card) is not cut at the first closing tag.
    def match_block(source)
      open = source.match(OPEN_TAG)
      return nil unless open

      name = Regexp.escape(open[1])
      nested_open = %r{<#{name}(?:\s[^>]*)?(?<!/)>}m
      close = %r{</#{name}>}
      cursor = open[0].length
      depth = 1

      while depth.positive?
        next_close = source.match(close, cursor)
        return nil unless next_close

        next_open = source.match(nested_open, cursor)
        if next_open && next_open.begin(0) < next_close.begin(0)
          depth += 1
          cursor = next_open.end(0)
        else
          depth -= 1
          cursor = next_close.end(0)
        end
      end

      {
        segment: {
          type: :block,
          name: open[1],
          attrs: open[2].to_s,
          content: source[open[0].length...(cursor - "</#{open[1]}>".length)],
        },
        consumed: cursor,
      }
    end

    def render_segment(segment)
      case segment[:type]
      when :text
        playground_html_content(segment[:content])
      when :self_closing
        render_component(segment[:name], parse_jsx_attrs(segment[:attrs]), nil)
      when :block
        inner = render_inner_content(segment[:content])
        render_component(segment[:name], parse_jsx_attrs(segment[:attrs]), inner)
      end
    end

    def render_inner_content(content)
      nested = self.class.new(view_context: @view_context, depth: @depth + 1).render(content)
      return nested if nested.present?

      TrustedHtml.plain_text(self.class.extract_jsx_text(content))
    end

    def render_component(name, props, block_content)
      kit = COMPONENT_KITS[name]

      return render_kit(kit, props, block_content) if kit && allowed_child_kit?(kit)

      caption_fallback(name, props, block_content)
    end

    def render_kit(kit, props, block_content)
      safe_props = Playground::PropFilter.filter_child_props(kit_name: kit, props: rename_rails_props(kit, props))

      if block_content.present?
        @view_context.pb_rails(kit, props: safe_props) { block_content }
      else
        @view_context.pb_rails(kit, props: safe_props.compact)
      end
    end

    def caption_fallback(name, props, block_content)
      return nil unless name == "Caption"

      text = props[:text] || block_content.to_s
      return nil if text.blank?

      %(<div class="#{CAPTION_FALLBACK_CLASS}">#{TrustedHtml.plain_text(text)}</div>).html_safe
    end

    def rename_rails_props(kit, props)
      renames = RAILS_PROP_RENAMES[kit]
      return props unless renames

      props.each_with_object({}) do |(name, value), renamed|
        target = renames.fetch(name, name)
        renamed[target] = value if target
      end
    end

    def allowed_child_kit?(kit)
      Playground::RailsPlaygroundKits.allowed_child_kit?(kit)
    end

    def parse_jsx_attrs(attr_string)
      props = {}

      attr_string.to_s.scan(/(\w+)="([^"]*)"/) do |name, value|
        props[camel_to_snake(name).to_sym] = value
      end

      attr_string.scan(/(\w+)=\{([^}]*)\}/) do |name, value|
        props[camel_to_snake(name).to_sym] = coerce_jsx_value(value.strip)
      end

      boolean_shorthand_attrs(attr_string).each do |name|
        snake = camel_to_snake(name).to_sym
        props[snake] = true unless props.key?(snake)
      end

      props
    end

    def boolean_shorthand_attrs(attr_string)
      # Strip name="..." / name={...} so words inside values (e.g. text="A dark caption")
      # are not treated as bare boolean props.
      remainder = attr_string.to_s
                             .gsub(/\w+="[^"]*"/, " ")
                             .gsub(/\w+=\{[^}]*\}/, " ")

      remainder.split(/\s+/).grep(/\A[a-zA-Z]\w*\z/)
    end

    def coerce_jsx_value(value)
      if (date = jsx_date_value(value))
        date
      elsif value.match?(/\A['"](.*)['"]\z/)
        Regexp.last_match(1)
      elsif value.match?(/\A-?\d+\z/)
        value.to_i
      elsif %w[true false].include?(value)
        value == "true"
      else
        value
      end
    end

    # new Date("2026-04-09T15:30:00.000Z") => Date (Rails Timeline items take a Date).
    def jsx_date_value(value)
      match = value.match(/\Anew Date\(\s*['"]([^'"]+)['"]\s*\)\z/)
      iso = match && match[1].match(ISO_DATE_PREFIX)
      iso ? ::Date.iso8601(iso[1]) : nil
    rescue ::Date::Error
      nil
    end

    def camel_to_snake(name)
      name
        .gsub(/([a-z0-9])([A-Z])/, '\1_\2')
        .tr("-", "_")
        .downcase
    end

    def playground_html_content(content)
      return nil if content.blank?

      TrustedHtml.plain_text(content)
    end
  end
end
