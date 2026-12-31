# frozen_string_literal: true

require "mcp_ui_server"
require "uri"

module PlaybookMcp
  module UiResource
  module_function

    RESOURCE_TYPE_SCHEMA = {
      type: "string",
      enum: HostPolicy::RESOURCE_TYPES,
      description: "MCP-UI resource type. raw_html inlines the document (hosts that only render inline HTML); " \
                   "external_url returns a short-lived /ui/:id link (keeps large dashboards out of the tool result). " \
                   "Omit for the server default.",
    }.freeze

    # external_url keeps the full HTML (with inlined icon SVGs) out of the MCP
    # tool result, which hosts truncate. Some hosts only render raw_html, so a
    # call can ask for it. external_url falls back to raw_html without an
    # absolute PLAYBOOK_MCP_ASSET_BASE_URL (local smoke tests).
    def build(uri:, html:, resource_type: nil)
      type = resolve_type(resource_type)
      cleaned = HtmlPostprocess.clean(html)
      base = public_base_url
      if base && type == "external_url"
        id = RenderStore.instance.put(cleaned)
        McpUiServer.create_ui_resource(
          uri: uri,
          content: { type: :external_url, iframeUrl: "#{base}/ui/#{id}" }
        )
      else
        McpUiServer.create_ui_resource(
          uri: uri,
          content: { type: :raw_html, htmlString: cleaned }
        )
      end
    end

    def resolve_type(requested)
      return HostPolicy.default_resource_type if requested.nil? || requested.to_s.strip.empty?

      type = requested.to_s.strip
      raise ValidationError, "resourceType must be one of #{HostPolicy::RESOURCE_TYPES.join(', ')}" unless HostPolicy::RESOURCE_TYPES.include?(type)

      type
    end

    def from_tool_args(args)
      return nil unless args.is_a?(Hash)

      args[:resourceType] || args["resourceType"] || args[:resource_type] || args["resource_type"]
    end

    def public_base_url
      base = Rails.application.config.playbook_mcp.asset_base_url.to_s.chomp("/")
      return nil if base.blank?

      uri = URI.parse(base)
      return nil unless uri.is_a?(URI::HTTP) && uri.host.present?

      base
    rescue URI::InvalidURIError
      nil
    end
  end
end
