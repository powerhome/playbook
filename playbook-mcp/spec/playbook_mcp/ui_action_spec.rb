# frozen_string_literal: true

require "spec_helper"

RSpec.describe PlaybookMcp::UiAction do
  describe ".resolve" do
    it "defaults charts to a prompt template" do
      action = described_class.resolve(nil)
      expect(action["type"]).to eq("prompt")
      expect(action["prompt"]).to include("{{category}}")
    end

    it "disables when type is none" do
      expect(described_class.resolve({ "type" => "none" })).to be_nil
      expect(described_class.resolve(false)).to be_nil
    end

    it "sanitizes a custom prompt" do
      action = described_class.resolve(
        "type" => "prompt",
        "prompt" => "Drill into {{category}} <script>x</script>"
      )
      expect(action["prompt"]).to include("Drill into {{category}}")
      expect(action["prompt"]).not_to include("<script>")
    end

    it "requires toolName for tool actions" do
      expect { described_class.resolve("type" => "tool") }.to raise_error(PlaybookMcp::ValidationError, /toolName/)
    end

    it "accepts a tool action" do
      action = described_class.resolve(
        "type" => "tool",
        "toolName" => "render_kit",
        "params" => { "kit" => "card", "label" => "{{category}}" }
      )
      expect(action["toolName"]).to eq("render_kit")
      expect(action.dig("params", "label")).to eq("{{category}}")
    end

    it "only allows this server's own tools" do
      %w[render_layout render_chart get_kit_schema].each do |name|
        expect(described_class.resolve("type" => "tool", "toolName" => name)["toolName"]).to eq(name)
      end
      %w[send_email list_kits Render_Kit].each do |name|
        expect { described_class.resolve("type" => "tool", "toolName" => name) }
          .to raise_error(PlaybookMcp::ValidationError, /toolName must be one of/)
      end
    end

    context "when PLAYBOOK_MCP_UI_ACTION_TYPES is prompt" do
      before { allow(Rails.application.config.playbook_mcp).to receive(:ui_action_types).and_return("prompt") }

      it "rejects tool and intent actions" do
        expect { described_class.resolve("type" => "tool", "toolName" => "render_kit") }
          .to raise_error(PlaybookMcp::ValidationError, /'tool' is turned off on this server \(allowed: prompt, none\)/)
        expect { described_class.resolve("type" => "intent", "intent" => "x") }
          .to raise_error(PlaybookMcp::ValidationError, /'intent' is turned off/)
      end

      it "still accepts prompts" do
        expect(described_class.resolve(nil)["type"]).to eq("prompt")
      end
    end

    it "ignores every action when clicks are off, so the chart still renders" do
      allow(Rails.application.config.playbook_mcp).to receive(:ui_action_types).and_return("none")
      [nil, { "type" => "prompt", "prompt" => "x" }, { "type" => "tool", "toolName" => "render_kit" }].each do |raw|
        expect(described_class.resolve(raw)).to be_nil
      end
    end

    it "rejects unknown types" do
      expect { described_class.resolve("type" => "link") }.to raise_error(PlaybookMcp::ValidationError, /type/)
    end
  end

  describe ".from_tool_args" do
    it "reads camelCase or snake_case kwargs" do
      expect(described_class.from_tool_args({ uiAction: { "type" => "none" } })).to eq("type" => "none")
      expect(described_class.from_tool_args({ ui_action: { "type" => "prompt" } })).to eq("type" => "prompt")
      expect(described_class.from_tool_args({})).to be_nil
    end
  end

  describe ".take_from_props" do
    it "keeps false and strips both spellings" do
      props, nested = described_class.take_from_props("text" => "Hi", "uiAction" => false, "ui_action" => { "type" => "prompt" })
      expect(props).to eq("text" => "Hi")
      expect(nested).to be(false)
      expect(described_class.take_from_props("ui_action" => false).last).to be(false)
    end

    it "strips nested uiAction so kit validation does not see it" do
      props, nested = described_class.take_from_props("text" => "Hi", "uiAction" => { "type" => "none" })
      expect(props).to eq("text" => "Hi")
      expect(nested).to eq("type" => "none")
    end
  end
end
