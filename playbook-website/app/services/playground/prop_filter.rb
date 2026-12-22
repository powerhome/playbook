# frozen_string_literal: true

module Playground
  # Filters playground props before they reach pb_rails.
  #
  # Trust rules:
  # - Only schema-defined props for the Rails platform are kept
  # - html_options / data / aria / style are never forwarded, at any nesting
  #   level (e.g. Table title_props: { html_options: ... })
  # - on_error, onchange and onkeyup are never forwarded (rendered as inline JS handlers,
  #   e.g. Image, Select, Textarea), nor is Select's attributes (any HTML attribute)
  # - Chart options (RailsPlaygroundKits::VERBATIM_KEY_PROPS) keep their keys as
  #   written and drop events, formatters, useHTML, renderTo, credits and prototype keys
  # - Code-like playground values are dropped
  # - ISO date strings for schema `Date` props become Date / DateTime objects
  # - Props typed string on React and number on Rails get numbers (non-numeric values are dropped)
  # - Icon-named props (icon, custom_icon, icon_right, …) that look like URLs or paths
  #   are dropped at any nesting level (SSRF / file-read defense)
  # - Link and image URLs must be relative or http(s) / mailto / tel (no javascript:)
  # - Values interpolated into inline CSS (Background custom_color, background_position)
  #   cannot contain characters that end the declaration
  # - Background image_url cannot contain characters that end its quoted CSS url('...')
  # - Props that kit JS reads as an element id or CSS selector (Copy Button, Popover,
  #   Tooltip) must be a plain id, or one #id / .class selector, so they cannot match
  #   other parts of the page
  # - tag must be a known HTML element (Draggable renders it as the tag name)
  # - Overlay layout must be one known direction and size (its size is written into inline CSS)
  # - input_options keeps only plain form attributes with plain values, because kits
  #   write it onto their <input> as attributes (no on* handlers, formaction, src, …)
  # - Rich Text Editor value must be plain text (the editor loads it as HTML)
  class PropFilter
    BLOCKED_PROP_NAMES = %w[
      html_options
      htmlOptions
      data
      aria
      style
      on_error
      onError
      onchange
      onkeyup
      attributes
    ].freeze

    # Dropped from chart options (VERBATIM_KEY_PROPS), with any *formatter key.
    BLOCKED_CHART_OPTION_KEYS = %w[__proto__ constructor prototype credits events renderTo useHTML].freeze
    # Same placeholder as IGNORED_KEY in the chart kit's highchartsOptions.ts.
    IGNORED_CHART_KEY = "pbIgnored"

    ICON_SOURCE_KEY = /(?:\A|_)icon(?:_|\z)/

    # Nested keys Rails kits read in camelCase (Advanced Table column cellAccessors).
    # Keep in sync with RAILS_CAMEL_CASE_KEYS in RailsCodeGenerator.ts.
    CAMEL_CASE_KEYS = %w[cellAccessors].freeze

    URL_PROP_KEYS = %w[
      link
      href
      url
      image_url
      avatar_url
    ].freeze

    SAFE_URL_SCHEMES = %w[http https mailto tel].freeze
    URL_SCHEME = /\A([a-z][a-z0-9+.-]*):/i

    CSS_VALUE_PROP_KEYS = %w[
      custom_color
      background_position
      height
      width
      min_height
      max_height
      min_width
      max_width
      z_index
    ].freeze

    SAFE_CSS_VALUE = %r{\A[\w\s#%.,()+\-/]*\z}

    # Background renders image_url inside url('...') without escaping it.
    CSS_URL_PROP_KEYS = %w[image_url].freeze
    CSS_URL_BREAKOUT = /['"\\[:cntrl:]]/
    # Kit JS builds `#${value}` selectors from these (Copy Button from, Popover and
    # Tooltip ids), and Copy Button builds one from its id.
    ELEMENT_ID_PROP_KEYS = %w[
      id
      from
      tooltip_id
      trigger_element_id
    ].freeze
    PLAIN_ELEMENT_ID = /\A[A-Za-z][\w-]{0,99}\z/
    # Every Rails kit takes id from KitBase, but the kit schemas do not list it.
    ID_PROP_DEFINITION = { "id" => { "platforms" => %w[rails] } }.freeze

    # Kit JS passes these to querySelector(All) (Tooltip trigger, Popover append_to).
    SELECTOR_PROP_KEYS = %w[
      trigger_element_selector
      append_to
    ].freeze
    SIMPLE_SELECTOR = /\A[#.][A-Za-z][\w-]{0,99}\z/
    APPEND_TO_KEYWORDS = %w[body parent].freeze

    # Draggable's container and item take any string as their tag name, and Rails
    # writes tag names unescaped. Every enum `tag` value in the kit schemas is listed.
    SAFE_TAG_NAMES = %w[
      a article aside button caption col div footer h1 h2 h3 h4 h5 h6 header img li main
      nav ol option p section span table tbody td tfoot th thead tr ul
    ].freeze

    # Overlay writes a percentage size into an inline linear-gradient.
    OVERLAY_LAYOUT_DIRECTIONS = %w[top bottom left right x y].freeze
    OVERLAY_LAYOUT_SIZE = /\A(?:full|xxs|xs|sm|md|lg|xl|\d{1,3}%)\z/

    # Keep in sync with INPUT_OPTION_KEYS in RailsCodeGenerator.ts.
    INPUT_OPTION_KEYS = %w[
      accept autocomplete checked classname disabled id max maxlength min minlength
      multiple name pattern placeholder readonly required step title value
    ].freeze
    # Rich Text Editor loads value into TipTap as HTML, so the preview only takes plain text.
    RICH_TEXT_MARKUP = /[<>]/

    # Keep in sync with ISO_DATE_PATTERN in RailsCodeGenerator.ts.
    ISO_DATE = /\A(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:Z|[+-](\d{2}):?(\d{2}))?)?\z/

    # Keep in sync with NUMERIC_STRING_PATTERN in RailsCodeGenerator.ts.
    NUMERIC_STRING = /\A-?\d+(\.\d+)?\z/

    def self.filter_kit_and_globals(kit_name:, props:, global_props: {})
      new(kit_name: kit_name).filter_kit_and_globals(props: props, global_props: global_props)
    end

    def self.filter_child_props(kit_name:, props:)
      new(kit_name: kit_name).filter_child_props(props)
    end

    def initialize(kit_name:)
      @kit_name = kit_name.to_s
    end

    def filter_kit_and_globals(props:, global_props: {})
      merged = filter_against(props, kit_prop_definitions)
      if kit_uses_global_props?
        filter_against(global_props, global_prop_definitions).each do |key, value|
          merged[key] = value
        end
      end
      merged
    end

    # Nested JSX/ERB children send one props hash that may include global props.
    def filter_child_props(props)
      Playground::PreviewLimits.validate_element_count!(props)
      merged = filter_against(props, kit_prop_definitions)
      if kit_uses_global_props?
        filter_against(props, global_prop_definitions).each do |key, value|
          merged[key] = value unless merged.key?(key)
        end
      end
      merged
    end

  private

    def filter_against(source, definitions)
      return {} unless source.is_a?(Hash)

      merged = {}
      source.each do |key, value|
        camel_key = key.to_s
        next if blocked_prop_name?(camel_key)

        definition = definition_for(definitions, camel_key)
        next if definition.blank?
        next unless prop_for_rails?(definition)
        next if unsupported_value?(value)
        next if unsafe_icon_source?(camel_key, value)
        next if unsafe_url_or_css_value?(camel_key, value)
        next if unsafe_dom_reference?(camel_key, value)
        next if unsafe_overlay_layout?(camel_key, value)
        next if unsafe_rich_text_value?(camel_key, value)

        Playground::PreviewLimits.validate_count_prop!(camel_to_snake(camel_key), value)

        converted =
          if Playground::RailsPlaygroundKits.verbatim_key_prop?(@kit_name, camel_to_snake(camel_key))
            verbatim_convert(value)
          elsif date_prop?(definition)
            convert_iso_date(value)
          elsif split_number_prop?(definition)
            convert_numeric_string(value)
          else
            camel_to_snake(camel_key) == "input_options" ? filter_input_options(value) : deep_convert(value)
          end
        next if converted.nil?

        merged[camel_to_snake(camel_key).to_sym] = converted
      end
      merged
    end

    def blocked_prop_name?(name)
      snaked = camel_to_snake(name)
      BLOCKED_PROP_NAMES.include?(name) || BLOCKED_PROP_NAMES.include?(snaked)
    end

    def icon_source_key?(name)
      camel_to_snake(name).match?(ICON_SOURCE_KEY)
    end

    def unsafe_icon_source?(key, value)
      return false unless icon_source_key?(key)

      case value
      when String
        unsafe_icon_string?(value)
      when Array
        value.any? { |item| unsafe_icon_source?(key, item) }
      else
        false
      end
    end

    def unsafe_icon_string?(value)
      trimmed = value.to_s.strip
      return true if trimmed.blank?
      return true if trimmed.include?("://")
      return true if trimmed.start_with?("|", "/", "~", ".", "\\")
      return true if trimmed.include?("..")
      return true if trimmed.include?("/") || trimmed.include?("\\")
      return true if trimmed.match?(%r{\A[A-Za-z]:[\\/]})
      return true if trimmed.downcase.include?(".svg")

      false
    end

    def unsafe_url_or_css_value?(key, value)
      return false unless value.is_a?(String)

      snaked = camel_to_snake(key)
      return true if CSS_URL_PROP_KEYS.include?(snaked) && value.match?(CSS_URL_BREAKOUT)
      return unsafe_url?(value) if URL_PROP_KEYS.include?(snaked)
      return !value.match?(SAFE_CSS_VALUE) if CSS_VALUE_PROP_KEYS.include?(snaked)

      false
    end

    # Nested ids (tree data, options) are data, not element references, so
    # deep_convert passes check_ids: false. Selectors and tags are always checked.
    def unsafe_dom_reference?(key, value, check_ids: true)
      snaked = camel_to_snake(key)

      if ELEMENT_ID_PROP_KEYS.include?(snaked)
        check_ids && !value.to_s.match?(PLAIN_ELEMENT_ID)
      elsif SELECTOR_PROP_KEYS.include?(snaked)
        !(value.to_s.match?(SIMPLE_SELECTOR) || (snaked == "append_to" && APPEND_TO_KEYWORDS.include?(value.to_s)))
      elsif snaked == "tag"
        !SAFE_TAG_NAMES.include?(value.to_s)
      else
        false
      end
    end

    def unsafe_overlay_layout?(key, value)
      return false unless @kit_name == "overlay" && camel_to_snake(key) == "layout"
      return true unless value.respond_to?(:to_hash) && value.to_hash.size == 1

      direction, size = value.to_hash.first
      !(OVERLAY_LAYOUT_DIRECTIONS.include?(direction.to_s) && size.to_s.match?(OVERLAY_LAYOUT_SIZE))
    end

    # Browsers ignore whitespace and control characters inside a scheme
    # ("java\tscript:"), so strip them before reading it.
    def unsafe_url?(value)
      scheme = value.gsub(/[[:space:][:cntrl:]]/, "")[URL_SCHEME, 1]
      scheme.present? && !SAFE_URL_SCHEMES.include?(scheme.downcase)
    end

    def definition_for(definitions, key)
      return definitions[key] if definitions.key?(key)

      camelized = snake_to_camel(key)
      return definitions[camelized] if definitions.key?(camelized)

      definitions[camel_to_snake(key)]
    end

    def prop_for_rails?(definition)
      platforms = definition["platforms"]
      platforms.blank? || platforms.include?("rails")
    end

    def unsupported_value?(value)
      return true if playground_code_expression?(value)

      if value.is_a?(String)
        trimmed = value.strip
        return true if trimmed.include?("=>") || trimmed.start_with?("function")
      end

      false
    end

    # Kit schema `Date` props: the playground sends ISO strings, but Rails kits
    # typed with Playbook::Props::Date only accept Date objects. Mirrors the
    # Date.parse / DateTime.parse emitted by RailsCodeGenerator.ts.
    def date_prop?(definition)
      definition["type"].to_s.downcase.match?(/\bdate\b/)
    end

    # Invalid ISO dates (e.g. 2026-02-30, 12:60) are dropped. The code generator
    # applies the same check and omits them, so copied ERB never raises Date::Error.
    def convert_iso_date(value)
      return deep_convert(value) unless value.is_a?(String)

      trimmed = value.strip
      match = ISO_DATE.match(trimmed)
      return value unless match
      return nil unless valid_iso_parts?(match)

      match[4] ? ::DateTime.iso8601(trimmed) : ::Date.iso8601(trimmed)
    rescue ::Date::Error
      nil
    end

    def valid_iso_parts?(match)
      year, month, day, hour, minute, second, offset_hour, offset_minute = match.captures.map { |part| part&.to_i }

      ::Date.valid_date?(year, month, day) &&
        (hour.nil? || hour < 24) && (minute.nil? || minute < 60) && (second.nil? || second < 60) &&
        (offset_hour.nil? || offset_hour < 24) && (offset_minute.nil? || offset_minute < 60)
    end

    def playground_code_expression?(value)
      value.is_a?(Hash) && value.key?("__playgroundCode")
    end

    # Split-typed props (e.g. HomeAddressStreet homeId: React string, Rails
    # number) share presets, so their string values must become numbers for
    # Playbook::Props::Number. Matches NumberControl's clearableNumber scope.
    def split_number_prop?(definition)
      type = definition["type"]
      type.is_a?(Hash) && type["rails"].to_s.downcase == "number" && type["react"].to_s.downcase != "number"
    end

    # Mirrors RailsCodeGenerator.ts: numbers are normalized (to_i is decimal, so
    # "010" is 10, matching Number("010") in NumberControl); blank and
    # non-numeric values are dropped so the preview and copied ERB both omit them.
    def convert_numeric_string(value)
      return deep_convert(value) unless value.is_a?(String)

      trimmed = value.strip
      return nil unless trimmed.match?(NUMERIC_STRING)

      trimmed.include?(".") ? trimmed.to_f : trimmed.to_i
    end

    def deep_convert(value)
      case value
      when Hash
        if playground_code_expression?(value)
          nil
        else
          # to_hash: request params arrive as HashWithIndifferentAccess, which keeps
          # string keys through transform_keys; nested kits (e.g. Avatar) need symbols.
          value.to_hash.each_with_object({}) do |(key, nested), converted|
            name = key.to_s
            snaked = camel_to_snake(name)
            next if blocked_prop_name?(name) || unsafe_icon_source?(name, nested) || unsafe_url_or_css_value?(name, nested)
            next if unsafe_dom_reference?(name, nested, check_ids: false)
            next if snaked == "input_options" && !nested.is_a?(Hash)

            Playground::PreviewLimits.validate_count_prop!(snaked, nested)
            converted_key = CAMEL_CASE_KEYS.include?(name) ? name : snaked
            converted[converted_key.to_sym] = snaked == "input_options" ? filter_input_options(nested) : deep_convert(nested)
          end
        end
      when Array
        value.map { |item| deep_convert(item) }
      else
        value
      end
    end

    # Chart options reach Highcharts as JSON with their keys as written. data
    # and style are real Highcharts keys here (series data, title style), and
    # nothing in the hash becomes an HTML attribute. The kit drops unsafe URLs,
    # credits and prototype keys; the preview also drops the keys the kit's
    # sanitize_options drops (events, formatters, useHTML), so typed options add
    # no handlers; format strings still pass through Highcharts' own HTML filter.
    # renderTo is dropped too: the kit passes its own container, but the chart
    # must never be pointed at another element on the page.
    def verbatim_convert(value)
      case value
      when Hash
        return nil if playground_code_expression?(value)

        value.to_hash.each_with_object({}) do |(key, nested), converted|
          name = key.to_s
          next if blocked_chart_option_key?(name)

          converted[name] = name == "keys" && nested.is_a?(Array) ? neutralize_chart_keys(nested) : verbatim_convert(nested)
        end
      when Array
        value.map { |item| verbatim_convert(item) }
      when String, Numeric, true, false, nil
        value
      end
    end

    def blocked_chart_option_key?(name)
      BLOCKED_CHART_OPTION_KEYS.include?(name) || name.downcase.end_with?("formatter")
    end

    # Highcharts maps series `keys` entries such as "dataLabels.useHTML" onto
    # point options. Rename an entry that names a blocked option, or is not a
    # plain string, to IGNORED_CHART_KEY (as the chart kit does) so the other
    # tuple positions stay aligned.
    def neutralize_chart_keys(keys)
      keys.map do |entry|
        safe = entry.is_a?(String) && entry.split(".").none? { |part| blocked_chart_option_key?(part) }
        safe ? entry : IGNORED_CHART_KEY
      end
    end

    def unsafe_rich_text_value?(key, value)
      @kit_name == "rich_text_editor" && camel_to_snake(key) == "value" && (!value.is_a?(String) || value.match?(RICH_TEXT_MARKUP))
    end

    def filter_input_options(value)
      return nil unless value.is_a?(Hash)

      # ERB children parse to symbol keys; request params arrive with string keys.
      value.to_hash.transform_keys(&:to_s).slice(*INPUT_OPTION_KEYS)
           .select { |key, option| safe_input_option?(key, option) }.transform_keys(&:to_sym)
    end

    # id gets the same check as kit ids (Rich Text Editor JS looks up its hidden input by it).
    def safe_input_option?(key, option)
      return option.is_a?(String) && option.match?(PLAIN_ELEMENT_ID) if key == "id"

      option.is_a?(String) || option.is_a?(Numeric) || option == true || option == false
    end

    def kit_prop_definitions
      @kit_prop_definitions ||= begin
        schema_props = kit_schema&.fetch("props", nil)
        if schema_props.present?
          ID_PROP_DEFINITION.merge(schema_props)
        else
          # Compound kits (flex/flex_item, card/card_header, …) have no
          # kit.schema.json under pb_#{path}/ — fall back to the Ruby kit class.
          kit_class_prop_definitions
        end
      end
    end

    def kit_class_prop_definitions
      klass = Playbook::KitResolver.resolve(@kit_name)
      return {} unless klass.respond_to?(:props)

      klass.props.each_with_object({}) do |(name, _definition), definitions|
        # Schema-shaped stub so definition_for / prop_for_rails? keep working.
        # KitBase already includes global props on the class.
        definitions[snake_to_camel(name.to_s)] = { "platforms" => %w[rails react] }
      end
    end

    def global_prop_definitions
      @global_prop_definitions ||= (global_props_schema || {}).fetch("props", {})
    end

    def kit_uses_global_props?
      # Class-prop fallback already includes KitBase globals — don't double-merge.
      return false if kit_schema.blank?

      kit_schema["globalProps"] == true
    end

    def kit_schema
      return @kit_schema if defined?(@kit_schema)

      # Root kits: pb_flex/kit.schema.json. Compound paths like flex/flex_item
      # resolve to a non-existent pb_flex/flex_item/kit.schema.json.
      @kit_schema = load_json(::Playbook.kit_path(@kit_name, "", "kit.schema.json"))
    end

    def global_props_schema
      @global_props_schema ||= load_json(
        Playbook::Engine.root.join("app/pb_kits/playbook/utilities/global-props.schema.json")
      ) || {}
    end

    def load_json(path)
      return nil unless path.respond_to?(:exist?) && path.exist?

      JSON.parse(path.read)
    rescue JSON::ParserError
      nil
    end

    def camel_to_snake(name)
      name
        .to_s
        .gsub(/([a-z0-9])([A-Z])/, '\1_\2')
        .tr("-", "_")
        .downcase
    end

    def snake_to_camel(name)
      parts = name.to_s.split("_")
      return name.to_s if parts.empty?

      parts[0] + parts[1..].map(&:capitalize).join
    end
  end
end
