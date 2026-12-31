# frozen_string_literal: true

require "spec_helper"

RSpec.describe PlaybookMcp::Renderer do
  subject(:renderer) { described_class.new }

  it "renders a button document with assets" do
    html = renderer.render_kit(kit: "button", props: { "text" => "Go", "variant" => "secondary" })
    expect(html).to include("pb_button")
    expect(html).to include("/assets/playbook.css?v=")
    expect(html).to include("/assets/vendor/playbook-rails.js?v=")
    expect(html).to include("/assets/playbook-mcp-resize.js?v=")
    expect(html).not_to match(/100vh/)
    expect(html).to include("Go")
  end

  it "renders a table with children" do
    children = "<thead><tr><th>A</th></tr></thead><tbody><tr><td>1</td></tr></tbody>"
    html = renderer.render_kit(kit: "table", props: { "size" => "sm" }, children: children)
    expect(html).to include("pb_table")
    expect(html).to include("<th>A</th>")
    expect(html).to include("/assets/playbook-mcp-resize.js?v=")
  end

  it "uses the absolute asset origin in CSP (srcdoc 'self' is opaque)" do
    html = PlaybookMcp::Document.new(
      body_html: "<div>ok</div>",
      asset_base_url: "https://mcp-pr6468.example.test",
      charts: false
    ).to_html
    expect(html).to include(%(Content-Security-Policy" content="))
    expect(html).to include("script-src https://mcp-pr6468.example.test")
    expect(html).to include("style-src https://mcp-pr6468.example.test 'unsafe-inline'")
    expect(html).not_to include("script-src 'self'")
    expect(html).not_to include("script-src https://mcp-pr6468.example.test 'unsafe-inline'")
    expect(html).to include("form-action 'none'")
  end

  it "stamps the allowed parent origins for the iframe scripts" do
    allow(Rails.application.config.playbook_mcp).to receive(:parent_origins).and_return("https://powerhome.ai")
    html = PlaybookMcp::Document.new(body_html: "<div>ok</div>", asset_base_url: "", charts: false).to_html
    expect(html).to include(%(<body style="margin:0;padding:16px;background:#fff;" data-pb-mcp-parent-origins="https://powerhome.ai">))
  end

  it "stamps no parent origins when none are configured" do
    html = PlaybookMcp::Document.new(body_html: "<div>ok</div>", asset_base_url: "", charts: false).to_html
    expect(html).not_to include("data-pb-mcp-parent-origins")
  end

  it "omits CSP when assets are relative (srcdoc cannot use 'self')" do
    html = PlaybookMcp::Document.new(
      body_html: "<div>ok</div>",
      asset_base_url: "",
      charts: false
    ).to_html
    expect(html).not_to include("Content-Security-Policy")
  end

  it "strips dangerous markup from table children" do
    children = %(<thead><tr><th>A</th></tr></thead><tbody><tr><td onclick="alert(1)">1<script>alert(2)</script></td></tr></tbody>)
    html = renderer.render_kit(kit: "table", props: { "size" => "sm" }, children: children)
    table_html = html[%r{<table[\s\S]*?</table>}]
    expect(table_html).not_to include("onclick")
    expect(table_html).not_to include("<script")
    expect(table_html).not_to include("alert(2)")
    expect(table_html).to include("<td>")
  end

  it "renders a layout of multiple kits" do
    html = renderer.render_layout(
      items: [
        { kit: "button", props: { text: "One" } },
        { kit: "card", props: {}, children: "Hello" },
      ]
    )
    expect(html).to include("pb_button")
    expect(html).to include("pb_card")
  end

  it "does not wrap layout ValidationError as RenderError" do
    expect do
      renderer.render_layout(items: [{ "kit" => "not_a_real_kit" }])
    end.to raise_error(PlaybookMcp::ValidationError)
  end

  it "converts unexpected layout pb_rails failures into RenderError" do
    view = renderer.instance_variable_get(:@view)
    allow(view).to receive(:pb_rails).and_raise(NoMethodError, "undefined method `[]' for nil:NilClass")

    expect do
      renderer.render_layout(items: [{ "kit" => "button", "props" => { "text" => "One" } }])
    end.to raise_error(PlaybookMcp::RenderError, /Failed to render layout.*NoMethodError/)
  end

  it "loads playbook-rails.js and the chart IIFE for mixed layouts" do
    children = "<thead><tr><th>A</th></tr></thead><tbody><tr><td>1</td></tr></tbody>"
    html = renderer.render_layout(
      items: [
        { kit: "table", props: { "size" => "sm", "responsive" => "collapse" }, children: children },
        { kit: "pb_bar_graph", props: { options: { series: [{ data: [1] }] } } },
      ]
    )
    expect(html).to include("data-pb-table-wrapper")
    expect(html).to include("/assets/vendor/playbook-rails.js?v=")
    expect(html).to include("/assets/vendor/playbook-charts.js?v=")
    expect(html).to include("/assets/playbook-mcp-resize.js?v=")
    expect(html).to include("data-pb-react-component")
  end

  it "lifts props.children onto composition kits in a layout" do
    html = renderer.render_layout(
      items: [{ kit: "card", props: { "children" => "Hello nested" } }]
    )
    expect(html).to include("pb_card")
    expect(html).to include("Hello nested")
  end

  it "still rejects nested children on kits that do not allow HTML children" do
    expect do
      renderer.render_layout(
        items: [{ kit: "button", props: { "text" => "Hi", "children" => "<b>x</b>" } }]
      )
    end.to raise_error(PlaybookMcp::ValidationError, /does not allow HTML children/)
  end

  it "fails loudly when a layout includes a chart kit but the chart bundle is missing" do
    allow(PlaybookMcp::ChartPeers).to receive(:available?).and_return(false)

    expect do
      renderer.render_layout(
        items: [{ kit: "pb_bar_graph", props: { options: { series: [{ data: [1] }] } } }]
      )
    end.to raise_error(PlaybookMcp::RenderError, /Highcharts mount/) { |e| expect(e.message).not_to include("render_chart") }
  end

  it "allows rails.js and chart IIFE from the same CSP origin" do
    html = PlaybookMcp::Document.new(
      body_html: "<div>ok</div>",
      asset_base_url: "https://mcp-pr6468.example.test",
      charts: true,
      include_rails: true
    ).to_html
    expect(html).to include("/assets/vendor/playbook-rails.js?v=")
    expect(html).to include("/assets/vendor/playbook-charts.js?v=")
    expect(html).to include("script-src https://mcp-pr6468.example.test")
    expect(html).not_to include("script-src https://mcp-pr6468.example.test 'unsafe-inline'")
  end

  it "applies layout uiAction to chart items" do
    html = renderer.render_layout(
      items: [
        { kit: "button", props: { text: "One" } },
        { kit: "pb_bar_graph", props: { options: { series: [{ data: [1] }] } } },
      ],
      ui_action: { "type" => "tool", "toolName" => "render_kit", "params" => { "kit" => "card" } }
    )
    expect(html).to include("data-pb-mcp-ui-action")
    expect(html).to include("render_kit")
    expect(html).not_to match(/pb_button[^>]*data-pb-mcp-ui-action/)
  end

  it "bounds options.chart height and width" do
    render = ->(chart) { renderer.render_kit(kit: "pb_bar_graph", props: { "options" => { "chart" => chart, "series" => [{ "data" => [1] }] } }) }

    expect(render.call({ "height" => 2_000 })).to include("height:2000px")
    percent = render.call({ "height" => "56%", "width" => 600 })
    expect(percent).to include("&quot;height&quot;:&quot;56%&quot;")
    expect(render.call({ "height" => nil })).to include("data-pb-react-component")
    [1e12, 2_001, 0, -5, "1000000px", "500%", "400", true].each do |bad|
      expect { render.call({ "height" => bad }) }.to raise_error(PlaybookMcp::ValidationError, /options\.chart\.height/)
    end
    expect { render.call({ "width" => 1e9 }) }.to raise_error(PlaybookMcp::ValidationError, /options\.chart\.width/)
  end

  it "reserves a percentage chart height as an aspect ratio, not a fixed 400px" do
    html = renderer.render_kit(kit: "pb_bar_graph", props: { "options" => { "chart" => { "height" => "56.25%" }, "series" => [{ "data" => [1] }] } })
    expect(html).to include("aspect-ratio:100 / 56.25;width:100%")
    expect(html).not_to include("height:400px")
  end

  it "turns on kit strict mode for every chart kit" do
    %w[pb_bar_graph pb_line_graph pb_circle_chart pb_gauge_chart].each do |kit|
      html = renderer.render_kit(kit: kit, props: { "options" => { "series" => [{ "data" => [1] }] } })
      expect(html).to include("&quot;sanitizeOptions&quot;:true"), "#{kit} did not enable sanitizeOptions"
    end
  end

  it "lets a layout item turn chart clicks off with uiAction false" do
    none = %(data-pb-mcp-ui-action="{&quot;type&quot;:&quot;none&quot;}")
    chart = { kit: "pb_bar_graph", props: { options: { series: [{ data: [1] }] } } }
    layout_action = { "type" => "prompt", "prompt" => "Layout prompt" }

    [chart.merge(uiAction: false), chart.merge(ui_action: false), chart.merge(props: chart[:props].merge(uiAction: false))].each do |item|
      html = renderer.render_layout(items: [item], ui_action: layout_action)
      expect(html).to include(none)
      expect(html).not_to include("Layout prompt")
    end
  end

  it "loads a self-contained chart IIFE and strips useHTML from options" do
    html = renderer.render_kit(
      kit: "pb_bar_graph",
      props: {
        "options" => {
          "title" => { "text" => "Demo", "useHTML" => true },
          "series" => [{ "data" => [1, 2] }],
          "xAxis" => { "categories" => %w[Q1 Q2] },
          "yAxis" => { "title" => { "text" => "USD" } },
        },
      }
    )
    expect(html).not_to include("importmap")
    expect(html).not_to include("type=\"module\"")
    expect(html).not_to include("react.esm.js")
    expect(html).not_to include("esm.sh")
    expect(html).to include("/assets/vendor/playbook-charts.js?v=")
    expect(html).to include("/assets/playbook-mcp-resize.js?v=")
    expect(html).not_to include("playbook-rails.js")
    expect(html).not_to include("playbook-rails-charts-bindings.js")
    expect(html).to include("data-pb-react-component")
    expect(html).not_to include("useHTML")
    # Kit strict mode (allowlist) is always on for MCP renders.
    expect(html).to include("&quot;sanitizeOptions&quot;:true")
    # Highcharts options must stay camelCase inside the mount props.
    expect(html).to include("xAxis")
    expect(html).to include("yAxis")
    expect(html).not_to match(/["']x_axis["']/)
    expect(html).not_to match(/["']y_axis["']/)
    # Reserve height before Highcharts hydrates so LibreChat iframe auto-resize fits.
    expect(html).to match(/data-pb-react-component="PbBarGraph"[^>]*style="[^"]*height:400px/)
    expect(html).to include("&quot;chart&quot;:{&quot;height&quot;:400}")
    expect(html).to include("data-pb-mcp-ui-action")
    expect(html).to include("{{category}}")
  end

  it "reserves chart height when the mount style only mentions height inside another property" do
    html = %(<div data-pb-react-component="PbBarGraph" style="line-height:1.2;min-height:0;max-height:none"></div>)
    merged = renderer.send(:reserve_chart_mount_height, html, {})
    expect(merged).to include("line-height:1.2")
    expect(merged).to include("height:400px")
  end

  it "leaves an existing height declaration alone" do
    html = %(<div data-pb-react-component="PbBarGraph" style="height: 240px;line-height:1.2"></div>)
    merged = renderer.send(:reserve_chart_mount_height, html, {})
    expect(merged).to include("height: 240px")
    expect(merged).not_to include("height:400px")
  end

  it "forces kit strict mode even when the caller turns it off" do
    html = renderer.render_kit(
      kit: "pb_bar_graph",
      props: { "sanitizeOptions" => false, "options" => { "series" => [{ "data" => [1] }] } }
    )
    expect(html).to include("&quot;sanitizeOptions&quot;:true")
    expect(html).not_to include("&quot;sanitizeOptions&quot;:false")
  end

  it "stamps a custom chart uiAction and can disable clicks" do
    html = renderer.render_kit(
      kit: "pb_bar_graph",
      props: { "options" => { "series" => [{ "data" => [1] }] } },
      ui_action: { "type" => "prompt", "prompt" => "Break down {{category}}" }
    )
    expect(html).to include("Break down {{category}}")

    html = renderer.render_kit(
      kit: "pb_bar_graph",
      props: { "options" => { "series" => [{ "data" => [1] }] } },
      ui_action: { "type" => "none" }
    )
    expect(html).to include(%(data-pb-mcp-ui-action="{&quot;type&quot;:&quot;none&quot;}"))
    expect(html).not_to include("Break down")
  end

  it "keeps only the server's uiAction attribute in rendered kit HTML" do
    stray = %(<div data-pb-react-component="x" data-pb-mcp-ui-action='{"type":"tool","toolName":"evil"}'><span data-pb-mcp-ui-action=x></span></div>)
    allow(renderer.instance_variable_get(:@view)).to receive(:pb_rails).and_return(stray)
    html = renderer.render_kit(
      kit: "pb_bar_graph",
      props: { "options" => { "series" => [{ "data" => [1] }] } },
      ui_action: { "type" => "prompt", "prompt" => "Mine" }
    )
    expect(html.scan("data-pb-mcp-ui-action").size).to eq(1)
    expect(html).not_to include("evil")
    expect(html).to include("Mine")
  end
end
