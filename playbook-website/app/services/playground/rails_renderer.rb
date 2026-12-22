# frozen_string_literal: true

require "playbook/pagination_renderer"

module Playground
  class RailsRenderer
    FLEX_ITEM_PROP_MAP = {
      "flexItemFixedSize" => :fixed_size,
      "flexItemGrow" => :grow,
      "flexItemShrink" => :shrink,
      "flexItemFlex" => :flex,
      "flexItemOrder" => :order,
      "flexItemAlignSelf" => :align_self,
      "flexItemDisplayFlex" => :display_flex,
    }.freeze

    # Element ids safe to use in CSS selectors and HTML attributes unescaped.
    PLAIN_ELEMENT_ID = /\A[A-Za-z][\w-]{0,99}\z/

    # Date picker config keys a single preview needs. Left out on purpose:
    # customQuickPickDates (labels are written as HTML), positionElement and the
    # controls/sync ids (CSS selectors that can reach other elements on the page).
    DATE_PICKER_CONFIG_KEYS = %w[
      allowInput closeOnSelect defaultDate disableDate disableRange disableWeekdays
      enableTime format hideIcon inline maxDate minDate mode pickerId plugins position
      required requiredIndicator selectionType showTimezone staticPosition
      thisRangesEndToday yearAscending yearRange
    ].freeze
    DEFAULT_YEAR_RANGE = [1900, 2100].freeze

    # Keep in sync with ADVANCED_TABLE_ID in RailsCodeGenerator.ts.
    ADVANCED_TABLE_ID = "advanced_table_playground"

    # Bounds the page count a pagination preview can request.
    MAX_PAGINATION_PAGES = 200
    PROGRESS_STEP_ITEM_PROP_MAP = {
      "progressStepItemStatus" => "status",
      "progressStepItemIcon" => "icon",
      "progressStepItemClassName" => "classname",
    }.freeze

    # Copy Button, Popover and Tooltip JS find their trigger by id. The preview owns
    # these ids so a typed value cannot point the kit at other elements on the page.
    # Keep in sync with RailsCodeGenerator.ts.
    COPY_BUTTON_ID = "rails-playground-copy-button"
    POPOVER_TRIGGER_ID = "rails-playground-popover-trigger"
    POPOVER_TOOLTIP_ID = "rails-playground-popover"
    TOOLTIP_TRIGGER_ID = "rails-playground-tooltip-trigger"
    TOOLTIP_ID = "rails-playground-tooltip"

    def initialize(view_context:, kit_name:, props: {}, global_props: {}, children: nil, structure_mode: nil, data_preset: nil)
      @view_context = view_context
      @kit_name = kit_name.to_s
      @props = normalize_hash(props)
      @global_props = normalize_hash(global_props)
      @children = children
      @structure_mode = structure_mode.to_s.presence
      @data_preset = data_preset.to_s.presence
    end

    def render
      Playground::PreviewLimits.with_element_budget do
        validate_payload_limits!
        validate_kit!

        { html: render_kit(build_merged_props), error: nil }
      end
    rescue Playground::PreviewLimits::LimitExceeded => e
      log_render_error(e)
      { html: nil, error: Playground::PreviewLimits::CLIENT_LIMIT_ERROR }
    rescue Playbook::Props::Error, StandardError => e
      log_render_error(e)
      { html: nil, error: Playground::PreviewLimits::CLIENT_ERROR }
    rescue SystemStackError => e
      log_render_error(e)
      { html: nil, error: Playground::PreviewLimits::CLIENT_ERROR }
    end

  private

    def validate_payload_limits!
      Playground::PreviewLimits.validate_payload!(
        props: @props,
        global_props: @global_props,
        children: @children
      )
    end

    def log_render_error(error)
      Rails.logger.error("Playground::RailsRenderer error: #{error.class}: #{error.message}")
    end

    def validate_kit!
      raise StandardError, "Kit is not enabled for the Rails Playground POC" unless Playground::RailsPlaygroundKits::POC_KITS.include?(@kit_name)

      raise StandardError, "Kit requires mock data and is not supported in the Rails Playground POC" if Playground::RailsPlaygroundKits::MOCK_DATA_KITS.include?(@kit_name)

      schema = kit_schema
      raise StandardError, "Kit does not support the Rails platform" unless schema.present? && Array(schema["platforms"]).include?("rails")
    end

    def render_kit(merged_props)
      case @kit_name
      when "dialog" then render_dialog_preview(merged_props)
      when "card" then render_card_preview(merged_props)
      when "flex" then render_flex_preview(merged_props)
      when "pagination" then render_pagination_preview(merged_props)
      when "empty_state" then render_centered_flex_preview(merged_props)
      when "progress_step" then render_progress_step_preview(merged_props)
      when "date_picker" then render_date_picker_preview(merged_props)
      when "advanced_table" then render_advanced_table_preview(merged_props)
      when "copy_button" then render_copy_button_preview(merged_props)
      when "popover" then render_popover_preview(merged_props)
      when "tooltip" then render_tooltip_preview(merged_props)
      else render_pb_kit(@kit_name, merged_props, block_content(merged_props))
      end
    end

    def render_pb_kit(kit, props = {}, block_content = nil, &block)
      props = {} if props.nil?

      if block_content.present?
        @view_context.pb_rails(kit, props: props) { block_content }
      elsif block_given?
        @view_context.pb_rails(kit, props: props, &block)
      else
        @view_context.pb_rails(kit, props: props)
      end
    end

    def render_flex_preview(merged_props)
      html = if @structure_mode == "controlled_flex_item"
               render_controlled_flex_item_preview(merged_props)
             else
               render_pb_kit("flex", merged_props, block_content(merged_props))
             end

      wrap_flex_doc_example(html)
    end

    def render_centered_flex_preview(merged_props)
      render_pb_kit("flex", { align: "center", justify: "center" }) do
        render_pb_kit(@kit_name, merged_props, block_content(merged_props))
      end
    end

    def render_progress_step_preview(merged_props)
      return render_pb_kit("progress_step", merged_props, block_content(merged_props)) unless @structure_mode == "progress_step_item_props"

      first_inner = block_content(merged_props.except(:text)) ||
                    TrustedHtml.plain_text(JsxChildrenRenderer.extract_jsx_text(@children))
      item_kit = "progress_step/progress_step_item"

      render_pb_kit("progress_step", merged_props, safe_join([
                                                               render_pb_kit(item_kit, progress_step_item_props_from_payload) { first_inner.presence || "" },
                                                               render_pb_kit(item_kit, { status: "active" }) { "Approve" },
                                                               render_pb_kit(item_kit, { status: "inactive" }) { "Publish" },
                                                             ]))
    end

    def progress_step_item_props_from_payload
      item_props = PROGRESS_STEP_ITEM_PROP_MAP.each_with_object({}) do |(panel_name, prop_name), props|
        value = @props[panel_name]
        props[prop_name] = value if value.present?
      end
      Playground::PropFilter.filter_child_props(kit_name: "progress_step/progress_step_item", props: item_props)
    end

    # Rails Date Picker starts flatpickr from an inline script, which playground
    # previews strip. Pass the kit's own config as JSON data instead (escaped by
    # content_tag); LiveExampleRails hands it to window.datePickerHelper.
    # The helper builds HTML and CSS selectors from picker_id, so only plain ids
    # get a calendar; anything else renders the input alone.
    def render_date_picker_preview(merged_props)
      date_picker = Playbook::PbDatePicker::DatePicker.new(merged_props)
      return render_pb_kit("date_picker", merged_props) unless date_picker.picker_id.to_s.match?(PLAIN_ELEMENT_ID)

      config = JSON.parse(date_picker.date_picker_config).slice(*DATE_PICKER_CONFIG_KEYS)
      config["yearRange"] = integer_year_range(config["yearRange"])
      config["plugins"] = config["plugins"] == true

      @view_context.content_tag(:div, render_pb_kit("date_picker", merged_props),
                                data: { rails_playground_date_picker: config })
    end

    # The helper writes the year list as HTML, so it only ever gets two integers.
    def integer_year_range(range)
      years = Array(range).map { |year| Integer(year, exception: false) }
      years.size == 2 && years.all? ? years : DEFAULT_YEAR_RANGE
    end

    # Rails Advanced Table rows come from the kit's playground data presets (the
    # same rows as the docs @table_data variables), never from the request: the
    # client sends only the preset key. Columns stay editable. custom_renderer is
    # dropped (Rails calls it as a lambda), and style values end up in inline CSS.
    def render_advanced_table_preview(merged_props)
      data = advanced_table_data_preset
      columns = advanced_table_columns(merged_props[:column_definitions])
      columns = advanced_table_columns(filtered_column_definitions(data["columnDefinitions"])) if columns.blank?

      render_pb_kit("advanced_table", merged_props.merge(
                                        table_data: JSON.parse(Array(data["tableData"]).to_json, symbolize_names: true),
                                        column_definitions: columns,
                                        row_styling: Array(merged_props[:row_styling]).filter_map { |style| safe_style_hash(style) },
                                        actions: advanced_table_actions(merged_props)
                                      ))
    end

    # Example buttons for the action bar, which is empty without actions.
    # Keep in sync with railsAdvancedTable.ts (hasAdvancedTableActions and the ERB).
    def advanced_table_actions(merged_props)
      return [] unless merged_props[:selectable_rows] && merged_props.fetch(:show_actions_bar, true)

      [
        { icon: "file-csv", id: "export-selected-rows-btn", aria: { label: "Export selected rows" } },
        { icon: "trash-alt", id: "delete-selected-rows-btn", aria: { label: "Delete selected rows" } },
      ].map { |props| render_pb_kit("circle_icon_button", props.merge(variant: "link")) }
    end

    def advanced_table_data_preset
      config = load_json(::Playbook.kit_path(@kit_name, "docs", "_playground.json")) || {}
      preset = config.dig("dataPresets", "presets", @data_preset) if @data_preset
      preset = nil if preset.is_a?(Hash) && preset["platforms"].present? && !preset["platforms"].include?("rails")
      preset.is_a?(Hash) ? preset : config.fetch("requiredProps", {})
    end

    def filtered_column_definitions(columns)
      Playground::PropFilter.filter_kit_and_globals(kit_name: @kit_name, props: { "columnDefinitions" => columns })[:column_definitions]
    end

    # Keep in sync with railsAdvancedTable.ts, which cleans the copied ERB.
    def advanced_table_columns(columns)
      return [] unless columns.is_a?(Array)

      columns.filter_map do |column|
        next unless column.is_a?(Hash)

        column = column.except(:custom_renderer)
        column[:column_styling] = safe_style_hash(column[:column_styling]) if column.key?(:column_styling)
        column[:columns] = advanced_table_columns(column[:columns]) if column.key?(:columns)
        sort_menu = safe_sort_menu(column.delete(:sort_menu))
        # The kit raises on an empty sort menu, so leave it out.
        column[:sort_menu] = sort_menu if sort_menu.any?
        column
      end
    end

    # Sort links stay on the page: anything but an in-page anchor becomes "#".
    def safe_sort_menu(items)
      Array(items).filter_map do |item|
        next unless item.is_a?(Hash)

        link = item[:link].to_s
        item.merge(link: link.match?(/\A#[\w-]*\z/) ? link : "#")
      end
    end

    def safe_style_hash(style)
      return {} unless style.is_a?(Hash)

      style.reject { |_, value| value.is_a?(String) && !value.match?(Playground::PropFilter::SAFE_CSS_VALUE) }
    end

    def wrap_flex_doc_example(html)
      %(<div class="flex-doc-example">#{html}</div>).html_safe
    end

    def render_controlled_flex_item_preview(merged_props)
      first_inner = block_content(merged_props.except(:text)) ||
                    TrustedHtml.plain_text(JsxChildrenRenderer.extract_jsx_text(@children))

      render_pb_kit("flex", merged_props, safe_join([
                                                      render_pb_kit("flex/flex_item", flex_item_props_from_payload) { first_inner.presence || "" },
                                                      render_pb_kit("flex/flex_item") { "2" },
                                                      render_pb_kit("flex/flex_item") { "3" },
                                                    ]))
    end

    def flex_item_props_from_payload
      payload_props(FLEX_ITEM_PROP_MAP)
    end

    # Rails Pagination takes a will_paginate collection (model) and the view.
    # The playground sends a page and page count instead; RailsCodeGenerator.ts
    # emits the same WillPaginate::Collection.new(current, 1, total).
    def render_pagination_preview(merged_props)
      total = bounded_integer(@props["total"], min: 1, max: MAX_PAGINATION_PAGES)
      current = bounded_integer(@props["current"], min: 1, max: total)

      render_pb_kit("pagination", merged_props.except(:model, :view).merge(
                                    model: WillPaginate::Collection.new(current, 1, total),
                                    view: @view_context
                                  ))
    end

    def bounded_integer(value, min:, max:)
      Integer(value.to_s, 10).clamp(min, max)
    rescue ArgumentError
      min
    end

    def render_card_preview(merged_props)
      props = merged_props.dup
      props[:dark] = true if props[:background].to_s == "dark" && !props.key?(:dark)

      return render_compound_card_preview(props) if compound_card_preview?

      render_pb_kit("card", props, block_content(props))
    end

    def compound_card_preview?
      %w[header_body full].include?(@structure_mode)
    end

    def render_compound_card_preview(card_props)
      card_props = card_props.except(:header_color, :header_color_striped)
      card_props[:padding] ||= "none"

      header_props = card_header_props_from_payload
      header_props[:padding] ||= "sm"
      body_content = block_content(card_props)

      render_pb_kit("card", card_props, safe_join([
        render_pb_kit("card/card_header", header_props) { "Header title" },
        render_pb_kit("card/card_body", { padding: "md" }) { body_content.presence || "" },
        *compound_card_footer,
      ].compact))
    end

    def compound_card_footer
      return [] unless @structure_mode == "full"

      [render_pb_kit("flex", { padding: "sm", justify: "end" }) do
        render_pb_kit("button", { text: "Action" })
      end]
    end

    def card_header_props_from_payload
      header_color = @props["headerColor"] || @props["header_color"]
      header_color_striped = @props["headerColorStriped"]
      header_color_striped = @props["header_color_striped"] if header_color_striped.nil?

      props = {}
      props[:header_color] = header_color.to_s if header_color.present?
      props[:header_color_striped] = header_color_striped == true || header_color_striped.to_s == "true" unless header_color_striped.nil?
      props
    end

    # Copy Button's tooltip finds the button by its id, so the preview always sets one.
    # `from` needs a source element the preview does not render.
    def render_copy_button_preview(merged_props)
      safe_join([
                  render_pb_kit("copy_button", merged_props.except(:from).merge(id: COPY_BUTTON_ID)),
                  render_pb_kit("textarea", { margin_top: "xs", placeholder: "Paste the copied text here" }),
                ])
    end

    def render_popover_preview(merged_props)
      props = merged_props.merge(trigger_element_id: POPOVER_TRIGGER_ID, tooltip_id: POPOVER_TOOLTIP_ID)

      render_pb_kit("flex", { justify: "center" }) do
        safe_join([
                    render_pb_kit("circle_icon_button", { icon: "info", variant: "secondary", id: POPOVER_TRIGGER_ID }),
                    render_pb_kit("popover", props, block_content(props)),
                  ])
      end
    end

    def render_tooltip_preview(merged_props)
      props = merged_props.except(:trigger_element_id)
                          .merge(trigger_element_selector: "##{TOOLTIP_TRIGGER_ID}", tooltip_id: TOOLTIP_ID)

      safe_join([
                  render_pb_kit("button", { text: tooltip_trigger_text(props), variant: "secondary", id: TOOLTIP_TRIGGER_ID }),
                  render_pb_kit("tooltip", props, block_content(props)),
                ])
    end

    def tooltip_trigger_text(props)
      props[:use_click_to_open] == true || props[:trigger_method].to_s == "click" ? "Click here" : "Hover here"
    end

    def render_dialog_preview(merged_props)
      dialog_id = merged_props[:id] || "rails-playground-dialog"
      merged_props[:id] = dialog_id
      merged_props[:confirm_button_id] ||= "#{dialog_id}-confirm"
      merged_props[:cancel_button_id] ||= "#{dialog_id}-cancel"

      safe_join([
                  render_pb_kit("button", {
                                  text: "Open Dialog",
                                  data: { "open-dialog": dialog_id },
                                }),
                  compound_dialog_preview?(merged_props) ? render_compound_dialog_preview(merged_props, dialog_id) : render_pb_kit("dialog", merged_props),
                ])
    end

    def compound_dialog_preview?(merged_props)
      return true if @structure_mode == "subcomponents"

      @children.present? && merged_props[:title].blank? && merged_props[:text].blank?
    end

    def render_compound_dialog_preview(merged_props, dialog_id)
      simple_props = merged_props.except(:title, :text, :cancel_button, :confirm_button)
      body_content = block_content(simple_props)

      render_pb_kit("dialog", simple_props, safe_join([
                                                        render_pb_kit("dialog/dialog_header", {
                                                                        id: dialog_id,
                                                                        title: "Header Title inside Dialog.Header",
                                                                      }),
                                                        body_content.present? ? render_pb_kit("dialog/dialog_body") { body_content } : render_pb_kit("dialog/dialog_body", { text: "" }),
                                                        render_pb_kit("dialog/dialog_footer", {
                                                                        cancel_button: "Cancel Button",
                                                                        confirm_button: "Okay",
                                                                        confirm_button_id: "#{dialog_id}-confirm",
                                                                        cancel_button_id: "#{dialog_id}-cancel",
                                                                        id: dialog_id,
                                                                      }),
                                                      ]))
    end

    def block_content(merged_props)
      children_renderer.render(@children, merged_props: merged_props)
    end

    def children_renderer
      @children_renderer ||= ChildrenRenderer.new(view_context: @view_context)
    end

    def payload_props(key_map)
      key_map.each_with_object({}) do |(camel, snake), props|
        value = @props[camel] || @props[camel_to_snake(camel)]
        next if value.nil? || value == ""

        props[snake] = value
      end
    end

    def safe_join(parts)
      TrustedHtml.safe_join(parts) || "".html_safe
    end

    def build_merged_props
      merged = Playground::PropFilter.filter_kit_and_globals(
        kit_name: @kit_name,
        props: @props,
        global_props: @global_props
      )

      ensure_required_kit_props(merged)
    end

    def ensure_required_kit_props(merged)
      case @kit_name
      when "dialog"
        merged[:id] ||= "rails-playground-dialog"
      when "dropdown"
        merged[:id] ||= "rails-playground-dropdown"
      when "advanced_table"
        merged[:id] ||= ADVANCED_TABLE_ID
      end

      merged
    end

    def kit_schema
      @kit_schema ||= load_json(::Playbook.kit_path(@kit_name, "", "kit.schema.json"))
    end

    def load_json(path)
      return nil unless path.exist?

      JSON.parse(path.read)
    rescue JSON::ParserError
      nil
    end

    def camel_to_snake(name)
      name
        .gsub(/([a-z0-9])([A-Z])/, '\1_\2')
        .tr("-", "_")
        .downcase
    end

    def normalize_hash(value)
      return {} unless value.is_a?(Hash)

      value
    end
  end
end
