# frozen_string_literal: true

require "spec_helper"

RSpec.describe PlaybookMcp::ChartOptionsSanitizer do
  it "removes useHTML and formatters" do
    options = {
      "title" => { "text" => "Hi", "useHTML" => true },
      "tooltip" => { "formatter" => "function(){}" },
      "series" => [{ "data" => [1, 2], "dataLabels" => { "useHTML" => true } }],
    }
    clean = described_class.sanitize(options)
    expect(clean.dig("title", "useHTML")).to be_nil
    expect(clean.dig("tooltip", "formatter")).to be_nil
    expect(clean.dig("series", 0, "dataLabels", "useHTML")).to be_nil
    expect(clean.dig("title", "text")).to eq("Hi")
  end

  it "strips Highcharts events so only the Playbook click bridge runs" do
    options = { "plotOptions" => { "series" => { "events" => { "click" => "bad()" }, "cursor" => "pointer" } } }
    clean = described_class.sanitize(options)
    expect(clean.dig("plotOptions", "series", "events")).to be_nil
    expect(clean.dig("plotOptions", "series", "cursor")).to eq("pointer")
  end

  it "removes event handlers and script URLs however the markup is written" do
    payloads = [
      %(<svg/onload=alert(1)>Q3),
      %(<img src=x onerror="alert(1)">Q3),
      %(<b title="a>b" onclick=alert(1)>Q3</b>),
      %(<a href="java&#115;cript:alert(1)">Q3</a>),
      %(<iframe srcdoc="<p>x</p>"></iframe>Q3),
    ]
    payloads.each do |payload|
      text = described_class.sanitize({ "title" => { "text" => payload } }).dig("title", "text")
      expect(text).not_to match(/on(load|error|click)|javascript|iframe/i), "#{payload} -> #{text}"
      expect(text).to include("Q3")
    end
  end

  it "leaves format strings without active content unchanged" do
    format = "<b>{series.name}</b>: {point.y} & more"
    expect(described_class.sanitize({ "tooltip" => { "pointFormat" => format } }).dig("tooltip", "pointFormat")).to eq(format)
  end

  it "strips script-like strings" do
    options = { "title" => { "text" => "<script>alert(1)</script>Ok" } }
    clean = described_class.sanitize(options)
    expect(clean.dig("title", "text")).not_to include("<script>")
    expect(clean.dig("title", "text")).to include("Ok")
  end

  it "drops prototype-polluting keys at any depth" do
    options = {
      "__proto__" => { "x" => 1 },
      "series" => [{ "data" => [1], "constructor" => { "prototype" => { "y" => 2 } } }],
      "chart" => { "prototype" => {}, "type" => "bar" },
    }
    clean = described_class.sanitize(options)
    expect(clean).not_to have_key("__proto__")
    expect(clean.dig("series", 0)).to eq("data" => [1])
    expect(clean["chart"]).to eq("type" => "bar")
  end

  it "keeps `keys` only as a plain array of strings" do
    keep = described_class.sanitize("series" => [{ "keys" => %w[name y] }])
    expect(keep.dig("series", 0, "keys")).to eq(%w[name y])

    [{ "a" => 1 }, ["name", { "x" => 1 }], %w[__proto__ y], "name"].each do |bad|
      clean = described_class.sanitize("series" => [{ "keys" => bad, "data" => [1] }])
      expect(clean.dig("series", 0)).to eq("data" => [1])
    end
  end

  it "drops link keys and anchor tags so nothing navigates the iframe" do
    options = {
      "title" => { "text" => %(<a href="https://evil.test">Q3</a> <A HREF='x'>more</A>) },
      "series" => [{ "data" => [{ "y" => 1, "url" => "https://evil.test" }], "point" => { "href" => "https://x" } }],
      "subtitle" => { "text" => "<abbr>ok</abbr>" },
    }
    clean = described_class.sanitize(options)
    expect(clean.dig("title", "text")).to eq("Q3 more")
    expect(clean.dig("series", 0, "data", 0)).to eq("y" => 1)
    expect(clean.dig("series", 0, "point")).to eq({})
    expect(clean.dig("subtitle", "text")).to eq("<abbr>ok</abbr>")
  end

  it "unwraps anchors whose earlier attribute hides a quoted '>'" do
    clean = described_class.sanitize({ "title" => { "text" => %(<a title="x>y" href="https://evil.test">Q3</a> <b>bold</b>) } })
    expect(clean.dig("title", "text")).to eq("Q3 <b>bold</b>")
  end
end
