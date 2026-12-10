# frozen_string_literal: true

require "playbook_mcp"

# Fill kit schema / playground caches on the boot thread. SchemaStore is a
# process-wide singleton and Puma is multithreaded — request threads only read.
PlaybookMcp::SchemaStore.instance
# Build the render store at boot too, so a bad PLAYBOOK_MCP_RENDER_* value fails the deploy.
PlaybookMcp::RenderStore.instance
# Same for the host policy (parent origins, click action types, resource type).
PlaybookMcp::HostPolicy.validate!
