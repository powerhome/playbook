# frozen_string_literal: true

require "spec_helper"

RSpec.describe PlaybookMcp::HostPolicy do
  let(:config) { Rails.application.config.playbook_mcp }

  it "parses parent origins from a comma or space separated list" do
    allow(config).to receive(:parent_origins).and_return("https://powerhome.ai, https://staging.powerhome.ai:8443")
    expect(described_class.parent_origins).to eq(%w[https://powerhome.ai https://staging.powerhome.ai:8443])
  end

  it "rejects a parent origin with a path or wildcard" do
    %w[https://powerhome.ai/ * powerhome.ai javascript:alert(1)].each do |bad|
      allow(config).to receive(:parent_origins).and_return(bad)
      expect { described_class.parent_origins }.to raise_error(ArgumentError, /PLAYBOOK_MCP_PARENT_ORIGINS/)
    end
  end

  it "accepts none to turn chart clicks off and rejects unknown action types" do
    allow(config).to receive(:ui_action_types).and_return("none")
    expect(described_class.ui_action_types).to eq([])

    allow(config).to receive(:ui_action_types).and_return("prompt,link")
    expect { described_class.ui_action_types }.to raise_error(ArgumentError, /unknown types: link/)
  end

  it "rejects an unknown default resource type" do
    allow(config).to receive(:resource_type).and_return("blob")
    expect { described_class.default_resource_type }.to raise_error(ArgumentError, /PLAYBOOK_MCP_RESOURCE_TYPE/)
  end
end
