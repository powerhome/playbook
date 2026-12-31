# frozen_string_literal: true

require "spec_helper"

RSpec.describe "MCP tools" do
  def deliver(args)
    JSON.parse(JSON.generate(args), symbolize_names: true)
  end

  it "list_kits returns rails kits" do
    response = PlaybookMcp::Tools::ListKits.call(**deliver(platform: "rails"), server_context: nil)
    payload = JSON.parse(response.content.first[:text])
    expect(payload["count"]).to be > 50
    expect(payload["kits"].map { |k| k["id"] }).to include("table", "button")
  end

  it "get_kit_schema returns schema and playground" do
    response = PlaybookMcp::Tools::GetKitSchema.call(**deliver(kit: "button"), server_context: nil)
    payload = JSON.parse(response.content.first[:text])
    expect(payload.dig("schema", "name")).to eq("Button")
    expect(payload["playground"]).to be_a(Hash)
  end

  it "render_kit returns a ui resource" do
    response = PlaybookMcp::Tools::RenderKit.call(
      **deliver(kit: "table", props: { size: "sm" }, children: "<thead><tr><th>X</th></tr></thead><tbody><tr><td>1</td></tr></tbody>"),
      server_context: nil
    )
    expect(response.error?).to be(false)
    ui = response.content.find { |c| (c[:type] || c["type"]) == "resource" }
    expect(ui.dig(:resource, :uri) || ui.dig("resource", "uri")).to start_with("ui://playbook/kit/table/")
  end

  it "render_kit inlines the document when the call asks for raw_html" do
    allow(Rails.application.config.playbook_mcp).to receive(:asset_base_url).and_return("https://mcp.example.com")
    response = PlaybookMcp::Tools::RenderKit.call(
      **deliver(kit: "badge", props: { text: "New" }, resourceType: "raw_html"),
      server_context: nil
    )
    expect(response.error?).to be(false)
    ui = response.content.find { |c| (c[:type] || c["type"]) == "resource" }
    expect(ui.dig(:resource, :mimeType)).to eq("text/html")
  end

  it "render_layout returns error: true when pb_rails fails after validation" do
    allow_any_instance_of(PlaybookMcp::Renderer).to receive(:render_fragment).and_raise(
      NoMethodError, "undefined method `[]' for nil:NilClass"
    )
    response = PlaybookMcp::Tools::RenderLayout.call(
      **deliver(items: [{ kit: "button", props: { text: "One" } }]),
      server_context: nil
    )
    expect(response.error?).to be(true)
    expect(response.content.first[:text]).to match(/Failed to render layout/)
  end

  context "when chart clicks are turned off (PLAYBOOK_MCP_UI_ACTION_TYPES=none)" do
    before do
      allow(Rails.application.config.playbook_mcp).to receive(:ui_action_types).and_return("none")
      allow(Rails.application.config.playbook_mcp).to receive(:asset_base_url).and_return("")
      allow(PlaybookMcp::ChartPeers).to receive(:available?).and_return(true)
    end

    it "still renders charts that ask for a click, without the click" do
      options = { series: [{ data: [1, 2] }] }
      action = { type: "prompt", prompt: "Drill into {{category}}" }
      chart = PlaybookMcp::Tools::RenderChart.call(**deliver(type: "bar", options: options, uiAction: action), server_context: nil)
      layout = PlaybookMcp::Tools::RenderLayout.call(
        **deliver(items: [{ kit: "pb_bar_graph", props: { options: options }, uiAction: action }]),
        server_context: nil
      )
      [chart, layout].each do |response|
        expect(response.error?).to be(false)
        html = response.content.find { |c| c[:type] == "resource" }.dig(:resource, :text)
        expect(html).to include(%(data-pb-mcp-ui-action="{&quot;type&quot;:&quot;none&quot;}"))
        expect(html).not_to include("Drill into")
      end
    end

    it "tells the model that clicks are off" do
      text = PlaybookMcp::Server.build.instructions
      expect(text).to include("Chart point clicks are turned off on this server")
      expect(text).not_to include("toolName")
    end
  end

  it "tells the caller when an icon was replaced" do
    skip "icon_path not configured" unless PlaybookMcp::IconCatalog.available?
    response = PlaybookMcp::Tools::RenderKit.call(
      **deliver(kit: "icon_stat_value", props: { icon: "not-a-real-icon-xyz", text: "x", value: 1 }),
      server_context: nil
    )
    text = response.content.find { |c| (c[:type] || c["type"]) == "text" }[:text]
    expect(text).to include("Icon 'not-a-real-icon-xyz' is not a playbook-icons id; rendered 'circle-info'")
  end

  it "prefers nested props.children over a blank children sibling" do
    allow(Rails.application.config.playbook_mcp).to receive(:asset_base_url).and_return("")
    layout = PlaybookMcp::Tools::RenderLayout.call(
      **deliver(items: [{ kit: "card", children: "", props: { children: "Hello layout" } }]),
      server_context: nil
    )
    kit = PlaybookMcp::Tools::RenderKit.call(
      **deliver(kit: "card", children: " ", props: { children: "Hello kit" }),
      server_context: nil
    )
    [[layout, "Hello layout"], [kit, "Hello kit"]].each do |response, text|
      expect(response.error?).to be(false)
      ui = response.content.find { |c| (c[:type] || c["type"]) == "resource" }
      expect(ui.dig(:resource, :text) || ui.dig("resource", "text")).to include(text)
    end
  end

  it "render_layout accepts children nested inside props" do
    allow(Rails.application.config.playbook_mcp).to receive(:asset_base_url).and_return("")
    response = PlaybookMcp::Tools::RenderLayout.call(
      **deliver(items: [{ kit: "card", props: { children: "Hello nested" } }]),
      server_context: nil
    )
    expect(response.error?).to be(false)
    ui = response.content.find { |c| (c[:type] || c["type"]) == "resource" }
    html = ui.dig(:resource, :text) || ui.dig("resource", "text")
    expect(html).to include("Hello nested")
  end

  it "render_layout returns error: true when the chart bundle is missing" do
    allow(PlaybookMcp::ChartPeers).to receive(:available?).and_return(false)
    response = PlaybookMcp::Tools::RenderLayout.call(
      **deliver(items: [{ kit: "pb_bar_graph", props: { options: { series: [{ data: [1] }] } } }]),
      server_context: nil
    )
    expect(response.error?).to be(true)
    expect(response.content.first[:text]).to match(/Highcharts mount/)
  end

  it "render_chart fails the same way without suggesting a retry when the bundle is missing" do
    allow(PlaybookMcp::ChartPeers).to receive(:available?).and_return(false)
    response = PlaybookMcp::Tools::RenderChart.call(**deliver(type: "bar", options: { series: [{ data: [1] }] }), server_context: nil)
    expect(response.error?).to be(true)
    expect(response.content.first[:text]).to include("no chart tool can render it")
    expect(response.content.first[:text]).not_to include("render it with render_chart")
  end

  it "list_icons returns playbook-icons names" do
    skip "icon_path not configured" unless PlaybookMcp::IconCatalog.available?

    response = PlaybookMcp::Tools::ListIcons.call(**deliver(query: "chart"), server_context: nil)
    expect(response.error?).to be(false)
    payload = JSON.parse(response.content.first[:text])
    expect(payload["icons"]).to include("chart-line")
  end

  it "icon_stat_value inlines SVG without XML prolog" do
    skip "icon_path not configured" unless PlaybookMcp::IconCatalog.available?

    html = PlaybookMcp::Renderer.new.render_kit(
      kit: "icon_stat_value",
      props: { "icon" => "chart-line", "text" => "Revenue", "value" => 1 }
    )
    expect(html).to include("<svg")
    expect(html).not_to include("<?xml")
  end

  it "render_chart maps bar to pb_bar_graph" do
    response = PlaybookMcp::Tools::RenderChart.call(
      **deliver(type: "bar", options: { series: [{ data: [1, 2, 3] }] }),
      server_context: nil
    )
    expect(response.error?).to be(false)
    ui = response.content.find { |c| (c[:type] || c["type"]) == "resource" }
    expect(ui.dig(:resource, :uri) || ui.dig("resource", "uri")).to include("pb_bar_graph")
  end

  it "render_chart returns error: true when props.options is a JSON string instead of an object" do
    response = PlaybookMcp::Tools::RenderChart.call(
      **deliver(type: "bar", props: { options: '{"series":[{"data":[1,2]}]}' }),
      server_context: nil
    )
    expect(response.error?).to be(true)
    expect(response.content.first[:text]).to include("Prop 'options' must be an object")
  end

  it "render_chart still rejects a string props.options when the options shorthand is also given" do
    response = PlaybookMcp::Tools::RenderChart.call(
      **deliver(type: "bar", props: { options: "oops" }, options: { series: [{ data: [1] }] }),
      server_context: nil
    )
    expect(response.error?).to be(true)
  end

  it "render_chart stamps uiAction onto the chart mount" do
    allow(Rails.application.config.playbook_mcp).to receive(:asset_base_url).and_return("")
    response = PlaybookMcp::Tools::RenderChart.call(
      **deliver(
        type: "bar",
        options: { series: [{ data: [1, 2] }] },
        uiAction: { type: "prompt", prompt: "Inspect {{series}}" }
      ),
      server_context: nil
    )
    expect(response.error?).to be(false)
    ui = response.content.find { |c| (c[:type] || c["type"]) == "resource" }
    html = ui.dig(:resource, :text) || ui.dig("resource", "text")
    expect(html).to include("Inspect {{series}}")
    expect(html).to include("data-pb-mcp-ui-action")
  end
end
