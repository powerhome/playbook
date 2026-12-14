# frozen_string_literal: true

module Playground
  # Caps for the Rails playground preview endpoint.
  # Keeps untrusted POST payloads from blowing request size, recursion depth or element count.
  module PreviewLimits
    MAX_REQUEST_BYTES = 64.kilobytes
    MAX_CHILDREN_BYTES = 8.kilobytes
    MAX_HASH_DEPTH = 8
    MAX_CHILDREN_DEPTH = 6
    MAX_PREVIEW_PER_MINUTE = 30
    MAX_COUNT_PROP_VALUE = 100
    # Kit templates loop over array and hash props (Filter nests one loop in another),
    # so rendering work grows with how many elements those collections hold.
    MAX_COLLECTION_ELEMENTS = 50
    # Across props, global_props and every child kit's props in one preview.
    MAX_TOTAL_ELEMENTS = 250
    ELEMENT_BUDGET_KEY = :playground_preview_element_budget
    # Kit props used as a loop count or output length (ProgressPills, SkeletonLoading, StatValue).
    COUNT_PROP_NAMES = %w[steps stack precision].freeze

    CLIENT_ERROR = "Failed to render preview"
    CLIENT_LIMIT_ERROR = "Preview input is too large or too deeply nested"
    CLIENT_RATE_LIMIT_ERROR = "Too many preview requests. Please try again shortly."

    class LimitExceeded < StandardError; end

    def self.validate_payload!(props:, global_props:, children:)
      validate_children_size!(children)
      validate_hash_depth!(props, label: "props")
      validate_hash_depth!(global_props, label: "global_props")
      validate_element_count!(props, global_props)
    end

    # Shares one MAX_TOTAL_ELEMENTS budget across every validate_element_count!
    # call in the block, so props parsed from ERB/JSX children count too.
    def self.with_element_budget
      state = ActiveSupport::IsolatedExecutionState
      previous = state[ELEMENT_BUDGET_KEY]
      state[ELEMENT_BUDGET_KEY] = MAX_TOTAL_ELEMENTS
      yield
    ensure
      state[ELEMENT_BUDGET_KEY] = previous
    end

    # Counts the elements of collections nested in each props hash; the top-level
    # keys are schema-filtered and do not drive template loops.
    def self.validate_element_count!(*prop_hashes)
      state = ActiveSupport::IsolatedExecutionState
      remaining = state[ELEMENT_BUDGET_KEY] || MAX_TOTAL_ELEMENTS
      prop_hashes.each do |prop_hash|
        next unless prop_hash.is_a?(Hash)

        prop_hash.each_value { |value| remaining = spend_elements!(value, remaining) }
      end
      state[ELEMENT_BUDGET_KEY] = remaining unless state[ELEMENT_BUDGET_KEY].nil?
    end

    def self.spend_elements!(value, remaining)
      return remaining unless value.is_a?(Hash) || value.is_a?(Array)

      raise LimitExceeded, "A collection prop exceeds #{MAX_COLLECTION_ELEMENTS} elements" if value.size > MAX_COLLECTION_ELEMENTS

      remaining -= value.size
      raise LimitExceeded, "Props exceed #{MAX_TOTAL_ELEMENTS} collection elements in total" if remaining.negative?

      values = value.is_a?(Hash) ? value.values : value
      values.reduce(remaining) { |left, nested| spend_elements!(nested, left) }
    end

    def self.validate_children_size!(children)
      return if children.blank?
      return if children.to_s.bytesize <= MAX_CHILDREN_BYTES

      raise LimitExceeded, "Children exceed #{MAX_CHILDREN_BYTES} bytes"
    end

    def self.validate_hash_depth!(value, label:, depth: 0)
      return unless value.is_a?(Hash) || value.is_a?(Array)

      raise LimitExceeded, "#{label} nesting exceeds depth #{MAX_HASH_DEPTH}" if depth > MAX_HASH_DEPTH

      values = value.is_a?(Hash) ? value.values : value
      values.each { |nested| validate_hash_depth!(nested, label: label, depth: depth + 1) }
    end

    # name is snake_case. Numeric strings count, since Rails number props coerce them.
    def self.validate_count_prop!(name, value)
      return unless COUNT_PROP_NAMES.include?(name)

      number = value.is_a?(String) ? Float(value, exception: false) : value
      return unless number.is_a?(Numeric)
      return if number.to_f.abs <= MAX_COUNT_PROP_VALUE

      raise LimitExceeded, "#{name} exceeds #{MAX_COUNT_PROP_VALUE}"
    end

    def self.validate_children_depth!(depth)
      return if depth <= MAX_CHILDREN_DEPTH

      raise LimitExceeded, "Children nesting exceeds depth #{MAX_CHILDREN_DEPTH}"
    end
  end
end
