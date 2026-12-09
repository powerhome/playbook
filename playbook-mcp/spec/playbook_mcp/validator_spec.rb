# frozen_string_literal: true

require "spec_helper"

RSpec.describe PlaybookMcp::Validator do
  subject(:validator) { described_class.new }

  it "accepts a valid button" do
    result = validator.validate_kit!(kit: "button", props: { "text" => "Hi", "variant" => "primary" })
    expect(result.ok?).to be(true)
  end

  it "rejects react-only function props" do
    result = validator.validate_kit!(kit: "button", props: { "onClick" => "x" })
    expect(result.ok?).to be(false)
    expect(result.errors.join).to include("onClick")
  end

  it "enforces button count conditional" do
    result = validator.validate_kit!(kit: "button", props: { "count" => 3, "variant" => "primary" })
    expect(result.ok?).to be(false)
    expect(result.errors.join).to match(/count|reaction/i)
  end

  it "allows reaction count" do
    result = validator.validate_kit!(kit: "button", props: { "count" => 3, "variant" => "reaction" })
    expect(result.ok?).to be(true)
  end

  describe "numeric limits" do
    it "caps loop-count numbers at the default max" do
      expect(validator.validate_kit!(kit: "skeleton_loading", props: { "stack" => 1_000 }).ok?).to be(true)
      result = validator.validate_kit!(kit: "skeleton_loading", props: { "stack" => 1_001 })
      expect(result.ok?).to be(false)
      expect(result.errors.join).to include("'stack' must be a finite number between -1000 and 1000")
      expect(validator.validate_kit!(kit: "stat_value", props: { "value" => 1, "precision" => 10**9 }).ok?).to be(false)
    end

    it "allows large display values" do
      expect(validator.validate_kit!(kit: "stat_value", props: { "value" => 12_345_678.9 }).ok?).to be(true)
      expect(validator.validate_kit!(kit: "stat_value", props: { "value" => 1e16 }).ok?).to be(false)
    end

    it "rejects non-finite numbers" do
      expect(validator.validate_kit!(kit: "stat_value", props: { "value" => Float::INFINITY }).ok?).to be(false)
      expect(validator.validate_kit!(kit: "stat_value", props: { "value" => Float::NAN }).ok?).to be(false)
    end
  end

  describe "nested values" do
    def table(rows)
      validator.validate_kit!(kit: "advanced_table", props: { "tableData" => rows, "columnDefinitions" => [{ "accessor" => "a", "label" => "A" }] })
    end

    it "accepts plain nested data, including '<' in text" do
      expect(table([{ "a" => "x < y", "n" => 5_000_000 }]).ok?).to be(true)
    end

    it "rejects markup in nested strings and keys" do
      result = table([{ "a" => "<img src=x onerror=alert(1)>" }])
      expect(result.ok?).to be(false)
      expect(result.errors.join).to include("'tableData' contains HTML markup")
      expect(table([{ "<b>" => "x" }]).ok?).to be(false)
      bad_label = validator.validate_kit!(kit: "advanced_table", props: { "tableData" => [], "columnDefinitions" => [{ "accessor" => "a", "label" => "</span><b>x" }] })
      expect(bad_label.errors.join).to include("'columnDefinitions' contains HTML markup")
    end

    it "limits nesting depth and nested number size" do
      deep = (1..11).reduce({ "a" => "x" }) { |acc, _| { "children" => [acc] } }
      expect(table([deep]).errors.join).to include("nested more than 10 levels")
      expect(table([{ "n" => 1e16 }]).errors.join).to include("outside")
    end

    it "does not reject Highcharts format strings in chart options" do
      options = { "tooltip" => { "pointFormat" => "<b>{point.y}</b>" }, "series" => [{ "data" => [1] }] }
      expect(validator.validate_kit!(kit: "pb_bar_graph", props: { "options" => options }).ok?).to be(true)
    end

    it "checks options for markup on kits that are not charts" do
      result = validator.validate_kit!(kit: "select", props: { "options" => [{ "value" => "a", "text" => "</script><b>" }] })
      expect(result.errors.join).to include("'options' contains HTML markup")
    end
  end

  describe "top-level string props" do
    it "rejects markup that could end an inline script" do
      result = validator.validate_kit!(kit: "date_picker", props: { "pickerId" => "date-1", "format" => "</script><meta http-equiv=refresh content=0>" })
      expect(result.ok?).to be(false)
      expect(result.errors.join).to include("Prop 'format' contains HTML markup")
    end

    it "rejects element ids that are bare identifiers, which would shadow page globals" do
      %w[ComponentRegistry Highcharts x].each do |bad|
        result = validator.validate_kit!(kit: "date_picker", props: { "pickerId" => bad })
        expect(result.errors.join).to include("Prop 'pickerId' must not be a bare identifier like '#{bad}'")
      end
      start_id = validator.validate_kit!(kit: "date_picker", props: { "pickerId" => "date-1", "startDateId" => "PbFormValidation" })
      expect(start_id.errors.join).to include("Prop 'startDateId' must not be a bare identifier")
    end

    it "accepts kebab-case element ids" do
      expect(validator.validate_kit!(kit: "date_picker", props: { "pickerId" => "date-range-1" }).ok?).to be(true)
    end

    it "accepts plain text, including '<'" do
      expect(validator.validate_kit!(kit: "button", props: { "text" => "a < b" }).ok?).to be(true)
    end
  end

  it "rejects unknown kits" do
    result = validator.validate_kit!(kit: "not_a_real_kit", props: {})
    expect(result.ok?).to be(false)
  end

  it "rejects HTML children on kits that do not allow them" do
    result = validator.validate_kit!(kit: "button", props: { "text" => "Hi" }, children: "<b>x</b>")
    expect(result.ok?).to be(false)
    expect(result.errors.join).to include("does not allow HTML children")
  end

  it "allows HTML children on table" do
    result = validator.validate_kit!(
      kit: "table",
      props: { "size" => "sm" },
      children: "<thead><tr><th>A</th></tr></thead><tbody><tr><td>1</td></tr></tbody>"
    )
    expect(result.ok?).to be(true)
  end

  it "rejects a JSON string for object props such as chart options" do
    options = '{"series":[{"data":[1,2]}]}'
    result = validator.validate_kit!(kit: "pb_bar_graph", props: { "options" => options })
    expect(result.ok?).to be(false)
    expect(result.errors.join).to include("Prop 'options' must be an object")
  end

  it "accepts a Hash for chart options" do
    result = validator.validate_kit!(kit: "pb_bar_graph", props: { "options" => { "series" => [{ "data" => [1, 2] }] } })
    expect(result.ok?).to be(true)
  end

  describe "layout limits" do
    let(:caption) { { "kit" => "caption", "props" => { "text" => "x" * 40 } } }

    it "rejects a layout whose combined payload exceeds the cap even when each item fits" do
      allow(Rails.application.config.playbook_mcp).to receive(:max_props_bytes).and_return(100)
      expect(validator.validate_kit!(kit: "caption", props: caption["props"]).ok?).to be(true)

      result = validator.validate_layout!(items: [caption, caption, caption])
      expect(result.ok?).to be(false)
      expect(result.errors.join).to include("Layout payload exceeds max size of 100 bytes")
    end

    it "counts HTML children toward the combined payload" do
      allow(Rails.application.config.playbook_mcp).to receive(:max_props_bytes).and_return(100)
      table = { "kit" => "table", "props" => {}, "children" => "<tbody>#{'<tr><td>1</td></tr>' * 4}</tbody>" }

      result = validator.validate_layout!(items: [table, table])
      expect(result.ok?).to be(false)
      expect(result.errors.join).to include("Layout payload exceeds")
    end

    it "rejects more items than PLAYBOOK_MCP_MAX_LAYOUT_ITEMS" do
      allow(Rails.application.config.playbook_mcp).to receive(:max_layout_items).and_return(2)

      result = validator.validate_layout!(items: Array.new(3) { { "kit" => "caption", "props" => { "text" => "a" } } })
      expect(result.ok?).to be(false)
      expect(result.errors.join).to include("layout has 3 items; max is 2")
    end

    it "accepts a layout within both limits" do
      result = validator.validate_layout!(items: [caption, caption])
      expect(result.ok?).to be(true)
    end
  end

  it "uses the rails type when schema type is split by platform" do
    result = validator.validate_kit!(kit: "stat_value", props: { "value" => 42 })
    expect(result.ok?).to be(true)

    result = validator.validate_kit!(kit: "stat_value", props: { "value" => "42" })
    expect(result.ok?).to be(false)
    expect(result.errors.join).to include("must be a number")
  end
end
