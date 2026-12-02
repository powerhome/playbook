# frozen_string_literal: true

require "prism"

module Playground
  # Reads the `props: { ... }` hash of a pb_rails call in playground ERB without
  # running it. Prism only parses the source; values come from literal nodes.
  #
  # Supported: strings, symbols, integers, floats, true/false/nil, arrays,
  # hashes, and Date.parse("YYYY-MM-DD"). Anything else (method calls,
  # variables, string interpolation) drops that key, so user ERB never runs.
  module RubyLiteral
    UNSUPPORTED = Object.new.freeze
    ISO_DATE = /\A\d{4}-\d{2}-\d{2}\z/

    def self.parse_hash(source)
      return {} if source.blank?

      result = Prism.parse(source)
      return {} if result.errors.any?

      body = result.value.statements.body
      return {} unless body.one? && body.first.is_a?(Prism::HashNode)

      value = literal(body.first, 0)
      value.is_a?(Hash) ? value : {}
    end

    def self.literal(node, depth)
      return UNSUPPORTED if depth > Playground::PreviewLimits::MAX_HASH_DEPTH

      case node
      when Prism::StringNode then node.unescaped.dup.force_encoding(Encoding::UTF_8)
      when Prism::SymbolNode then node.unescaped.to_sym
      when Prism::IntegerNode, Prism::FloatNode then node.value
      when Prism::TrueNode then true
      when Prism::FalseNode then false
      when Prism::NilNode then nil
      when Prism::ArrayNode then array_literal(node, depth)
      when Prism::HashNode, Prism::KeywordHashNode then hash_literal(node, depth)
      when Prism::CallNode then date_literal(node)
      else UNSUPPORTED
      end
    end

    def self.array_literal(node, depth)
      values = node.elements.map { |element| literal(element, depth + 1) }
      values.include?(UNSUPPORTED) ? UNSUPPORTED : values
    end

    def self.hash_literal(node, depth)
      node.elements.each_with_object({}) do |element, hash|
        next unless element.is_a?(Prism::AssocNode)

        key = hash_key(element.key)
        value = literal(element.value, depth + 1)
        next if key.nil? || value.equal?(UNSUPPORTED)

        hash[key] = value
      end
    end

    def self.hash_key(node)
      case node
      when Prism::SymbolNode, Prism::StringNode then node.unescaped.to_sym
      end
    end

    # Date.parse("2026-04-09") / Date.iso8601(...) only, with an ISO date.
    def self.date_literal(node)
      return UNSUPPORTED unless %i[parse iso8601].include?(node.name)
      return UNSUPPORTED unless date_constant?(node.receiver)

      args = node.arguments&.arguments || []
      return UNSUPPORTED unless args.one? && args.first.is_a?(Prism::StringNode)

      text = args.first.unescaped
      return UNSUPPORTED unless text.match?(ISO_DATE)

      ::Date.iso8601(text)
    rescue ::Date::Error
      UNSUPPORTED
    end

    def self.date_constant?(node)
      case node
      when Prism::ConstantReadNode then node.name == :Date
      when Prism::ConstantPathNode then node.parent.nil? && node.name == :Date
      else false
      end
    end

    private_class_method :literal, :array_literal, :hash_literal, :hash_key, :date_literal, :date_constant?
  end
end
