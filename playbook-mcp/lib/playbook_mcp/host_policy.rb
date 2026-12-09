# frozen_string_literal: true

module PlaybookMcp
  # What the embedding host is trusted with. Values come from PLAYBOOK_MCP_* env
  # (see config/application.rb) and are checked at boot, so a typo fails the deploy.
  module HostPolicy
    UI_ACTION_TYPES = %w[prompt tool intent].freeze
    RESOURCE_TYPES = %w[external_url raw_html].freeze
    ORIGIN = %r{\Ahttps?://[a-z0-9.-]+(?::\d{1,5})?\z}i

  module_function

    # Parent pages allowed to receive iframe postMessages and to frame /ui/:id.
    # Empty means any parent ("*"), for local hosts only.
    def parent_origins
      list(config.parent_origins).each do |origin|
        raise ArgumentError, "PLAYBOOK_MCP_PARENT_ORIGINS entry '#{origin}' must be a scheme://host[:port] origin" unless ORIGIN.match?(origin)
      end
    end

    # Click action types charts may carry. "none" (or empty) turns clicks off.
    def ui_action_types
      types = list(config.ui_action_types)
      return [] if types == ["none"]

      unknown = types - UI_ACTION_TYPES
      raise ArgumentError, "PLAYBOOK_MCP_UI_ACTION_TYPES has unknown types: #{unknown.join(', ')} (allowed: #{UI_ACTION_TYPES.join(', ')}, or none)" if unknown.any?

      types
    end

    # Default MCP-UI resource type; a render call may ask for the other one.
    def default_resource_type
      type = config.resource_type.to_s.strip
      return "external_url" if type.empty?
      raise ArgumentError, "PLAYBOOK_MCP_RESOURCE_TYPE must be one of #{RESOURCE_TYPES.join(', ')}" unless RESOURCE_TYPES.include?(type)

      type
    end

    def validate!
      parent_origins
      ui_action_types
      default_resource_type
    end

    def list(value)
      value.to_s.split(/[\s,]+/).map(&:strip).reject(&:empty?)
    end

    def config
      Rails.application.config.playbook_mcp
    end
  end
end
