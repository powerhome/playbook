# frozen_string_literal: true

Rails.application.config.after_initialize do
  next unless Rails.env.production?

  raise "PLAYBOOK_MCP_KEYS must be set in production (comma-separated consumer:key pairs)" if Rails.application.config.playbook_mcp.consumer_keys.empty?
  # Empty means postMessage "*" and frame-ancestors *: any page could frame renders and receive clicks.
  raise "PLAYBOOK_MCP_PARENT_ORIGINS must be set in production (comma-separated host origins)" if PlaybookMcp::HostPolicy.parent_origins.empty?
end
