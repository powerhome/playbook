# frozen_string_literal: true

module PlaybookMcp
  class Validator
    # Kits use numeric props as loop counts and output lengths (star rating,
    # progress pills, skeleton stacks, precision), so every number is capped
    # here rather than relying on each kit to cap itself.
    DEFAULT_NUMBER_MAX = 1_000
    # Display-only values (stat values, ids, sizes, ms timeouts) may be large.
    DISPLAY_NUMBER_PROPS = %w[value max count total current homeId maxSize timeout autoClose].freeze
    DISPLAY_NUMBER_MAX = 1e15
    # Limits for values inside array/object props (table data, chart options).
    MAX_NESTING_DEPTH = 10
    NESTED_NUMBER_MAX = 1e15
    # Tag-like markup. Plain text such as "a < b" is still allowed.
    MARKUP = %r{<[a-z!/?]}i
    # Opaque Highcharts config on chart kits only: format strings may carry
    # SVG-text markup, and ChartOptionsSanitizer plus kit strict mode handle it.
    # Other kits' `options` (dropdown, select, typeahead) are checked.
    CHART_MARKUP_EXEMPT_PROPS = %w[options].freeze
    # An element id that is a bare JS identifier becomes window[id] and can shadow
    # globals the page bundles read (`window.ComponentRegistry || …`, Highcharts).
    ID_PROP = /\A(?:id|\w+Id)\z/
    JS_IDENTIFIER = /\A[A-Za-z_$][\w$]*\z/

    Result = Struct.new(:ok?, :errors, keyword_init: true) do
      def self.success
        new(ok?: true, errors: [])
      end

      def self.failure(errors)
        new(ok?: false, errors: Array(errors))
      end
    end

    def initialize(store: SchemaStore.instance)
      @store = store
    end

    def validate_kit!(kit:, props: {}, children: nil)
      errors = []
      kit = kit.to_s

      begin
        schema = @store.schema_for(kit)
      rescue ValidationError => e
        return Result.failure([e.message])
      end

      errors << "Kit '#{kit}' does not support the rails render path" unless (schema["platforms"] || []).include?("rails")

      camel_props = Props.deep_stringify_keys(props || {})
      errors.concat(validate_props(schema, camel_props, chart: @store.chart_kit?(kit)))
      errors.concat(validate_conditionals(kit, camel_props))

      errors << "Kit '#{kit}' does not allow HTML children" if children.present? && !HtmlSanitizer.children_allowed?(kit)

      max_bytes = Rails.application.config.playbook_mcp.max_props_bytes
      size = Props.byte_size(camel_props) + children.to_s.bytesize
      errors << "Payload exceeds max size of #{max_bytes} bytes" if size > max_bytes

      errors.empty? ? Result.success : Result.failure(errors)
    end

    def validate_layout!(items:)
      items = Array(items)
      config = Rails.application.config.playbook_mcp

      # Bound the whole request, not only each item: many max-sized kits would
      # otherwise multiply pb_rails work and RenderStore HTML past the documented cap.
      return Result.failure(["layout has #{items.size} items; max is #{config.max_layout_items}"]) if items.size > config.max_layout_items

      total_bytes = items.sum { |item| layout_item_bytes(item) }
      return Result.failure(["Layout payload exceeds max size of #{config.max_props_bytes} bytes"]) if total_bytes > config.max_props_bytes

      errors = []
      items.each_with_index do |item, index|
        item = item.transform_keys(&:to_sym) if item.is_a?(Hash)
        kit = item[:kit] || item["kit"]
        props = item[:props] || item["props"] || {}
        children = item[:children] || item["children"]
        result = validate_kit!(kit: kit, props: props, children: children)
        next if result.ok?

        result.errors.each { |err| errors << "items[#{index}]: #{err}" }
      end
      errors << "layout items must not be empty" if items.empty?
      errors.empty? ? Result.success : Result.failure(errors)
    end

  private

    # Same measure as validate_kit!: props JSON + children HTML.
    def layout_item_bytes(item)
      return 0 unless item.is_a?(Hash)

      item = item.transform_keys(&:to_sym)
      Props.byte_size(item[:props] || {}) + item[:children].to_s.bytesize
    end

    def validate_props(schema, camel_props, chart:)
      errors = []
      prop_defs = schema["props"] || {}
      global = @store.global_props["props"] || {}

      camel_props.each do |key, value|
        definition = prop_defs[key] || (schema["globalProps"] ? global[key] : nil)
        unless definition
          errors << "Unknown prop '#{key}' for #{schema['name']}"
          next
        end

        platforms = definition["platforms"]
        errors << "Prop '#{key}' is not available on rails (platforms: #{platforms.join(', ')})" if platforms && !platforms.include?("rails")

        errors.concat(validate_type(key, value, definition))
        errors.concat(validate_value(key, value, check_markup: !(chart && CHART_MARKUP_EXEMPT_PROPS.include?(key))))
      end

      errors
    end

    def validate_type(key, value, definition)
      type = rails_schema_type(definition)
      case type
      when "boolean"
        return ["Prop '#{key}' must be a boolean"] unless [true, false].include?(value)
      when "number", "numeric"
        return ["Prop '#{key}' must be a number"] unless value.is_a?(Numeric)
      when "enum"
        values = definition["values"] || []
        return ["Prop '#{key}' must be one of #{values.inspect}"] unless values.map(&:to_s).include?(value.to_s) || value.nil?
      when "string"
        return ["Prop '#{key}' must be a string"] unless value.nil? || value.is_a?(String)
      when "GenericObject", "object"
        # e.g. chart `options`. A JSON string would otherwise be replaced by {} at render time.
        return ["Prop '#{key}' must be an object, not #{value.class.name.downcase}"] unless value.nil? || value.is_a?(Hash)
      when "function"
        return ["Prop '#{key}' is a function and cannot be rendered server-side"]
      end
      []
    end

    # Top-level numbers get the kit cap; strings get the markup check (kits such
    # as date_picker embed props in inline <script> JSON, where "</script>" would
    # end the element); nested values get depth, markup and size checks.
    def validate_value(key, value, check_markup:)
      if value.is_a?(Numeric)
        max = DISPLAY_NUMBER_PROPS.include?(key) ? DISPLAY_NUMBER_MAX : DEFAULT_NUMBER_MAX
        return number_in_range?(value, max) ? [] : ["Prop '#{key}' must be a finite number between -#{max.to_i} and #{max.to_i}"]
      end
      return string_errors(key, value, check_markup: check_markup) if value.is_a?(String)
      return [] unless value.is_a?(Hash) || value.is_a?(Array)

      error = nested_error(value, check_markup: check_markup)
      error ? ["Prop '#{key}' #{error}"] : []
    end

    def string_errors(key, value, check_markup:)
      return ["Prop '#{key}' contains HTML markup"] if check_markup && value.match?(MARKUP)
      return ["Prop '#{key}' must not be a bare identifier like '#{value}' (it would shadow page globals); use kebab-case such as 'kpi-#{value.downcase}'"] if key.match?(ID_PROP) && value.match?(JS_IDENTIFIER)

      []
    end

    def nested_error(value, check_markup:, depth: 1)
      return "is nested more than #{MAX_NESTING_DEPTH} levels deep" if depth > MAX_NESTING_DEPTH

      children = case value
                 when Hash
                   return "contains markup in a key" if check_markup && value.keys.any? { |k| k.to_s.match?(MARKUP) }

                   value.values
                 when Array then value
                 end
      children.each do |child|
        error = case child
                when Hash, Array then nested_error(child, check_markup: check_markup, depth: depth + 1)
                when String then "contains HTML markup in a nested value" if check_markup && child.match?(MARKUP)
                when Numeric then "contains a number outside ±#{NESTED_NUMBER_MAX.to_i}" unless number_in_range?(child, NESTED_NUMBER_MAX)
                end
        return error if error
      end
      nil
    end

    def number_in_range?(value, max)
      return false if value.is_a?(Float) && !value.finite?

      value.abs <= max
    end

    # Kit schemas store a string, or `{ "react" => "...", "rails" => "..." }` when platforms differ.
    def rails_schema_type(definition)
      type = definition["type"]
      type.is_a?(Hash) ? type["rails"] || type["react"] : type
    end

    def validate_conditionals(kit, camel_props)
      playground = @store.playground_for(kit)
      return [] unless playground

      conditionals = playground["conditionals"] || {}
      errors = []

      conditionals.each do |prop_name, rule|
        next unless camel_props.key?(prop_name)

        case rule
        when Hash
          if rule["requires"].is_a?(String)
            required = rule["requires"]
            errors << "Prop '#{prop_name}' requires '#{required}' to be set" unless present?(camel_props[required])
          elsif rule["requires"].is_a?(Hash)
            rule["requires"].each do |req_key, req_val|
              errors << "Prop '#{prop_name}' requires #{req_key}=#{req_val.inspect} (got #{camel_props[req_key].inspect})" unless camel_props[req_key].to_s == req_val.to_s
            end
          end
        when String
          errors << "Prop '#{prop_name}' requires '#{rule}' to be set" unless present?(camel_props[rule])
        end
      end

      errors
    end

    def present?(value)
      !value.nil? && !(value.respond_to?(:empty?) && value.empty?)
    end
  end
end
