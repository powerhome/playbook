# frozen_string_literal: true

require "rails_helper"

RSpec.describe Playground::PropFilter do
  describe ".filter_kit_and_globals" do
    def percent_for(value)
      described_class.filter_kit_and_globals(kit_name: "progress_simple", props: { "percent" => value })[:percent]
    end

    it "coerces numeric strings for Rails number props only" do
      filtered = described_class.filter_kit_and_globals(
        kit_name: "progress_simple",
        props: { "percent" => "50", "width" => "120" }
      )

      expect(filtered[:percent]).to eq(50)
      expect(filtered[:width]).to eq("120")
    end

    it "reads plain decimals as base 10 numbers, including zero and decimals" do
      expect(percent_for("010")).to eq(10)
      expect(percent_for("0")).to eq(0)
      expect(percent_for("26.5")).to eq(26.5)
      expect(percent_for("-5")).to eq(-5)
    end

    it "drops non-decimal strings on split number props and trims decimals" do
      ["1,428", "0x10", "1_000", "1e3", ""].each do |input|
        expect(percent_for(input)).to be_nil
      end
      expect(percent_for(" 5")).to eq(5)
    end
  end

  describe ".filter_child_props" do
    it "keeps compound flex_item props when no nested kit.schema.json exists" do
      filtered = described_class.filter_child_props(
        kit_name: "flex/flex_item",
        props: {
          "fixedSize" => "250px",
          "grow" => true,
          "html_options" => { "onclick" => "alert(1)" },
        }
      )

      expect(filtered[:fixed_size]).to eq("250px")
      expect(filtered[:grow]).to be(true)
      expect(filtered).not_to have_key(:html_options)
    end

    it "keeps card_header and dialog_header kit props" do
      header = described_class.filter_child_props(
        kit_name: "card/card_header",
        props: { "headerColor" => "category_2", "padding" => "sm" }
      )
      expect(header[:header_color]).to eq("category_2")
      expect(header[:padding]).to eq("sm")

      dialog_header = described_class.filter_child_props(
        kit_name: "dialog/dialog_header",
        props: { "title" => "Hello", "id" => "dlg-1" }
      )
      expect(dialog_header[:title]).to eq("Hello")
      expect(dialog_header[:id]).to eq("dlg-1")
    end

    it "still drops blocked option hashes on compound kits" do
      filtered = described_class.filter_child_props(
        kit_name: "card/card_body",
        props: {
          "padding" => "md",
          "data" => { "x" => "1" },
          "aria" => { "label" => "x" },
          "style" => "color: red",
        }
      )

      expect(filtered[:padding]).to eq("md")
      expect(filtered).not_to have_key(:data)
      expect(filtered).not_to have_key(:aria)
      expect(filtered).not_to have_key(:style)
    end
  end

  describe "Date props" do
    it "converts ISO strings to Date and DateTime objects" do
      filtered = described_class.filter_kit_and_globals(
        kit_name: "date_range_inline",
        props: { "startDate" => "2026-04-09", "endDate" => "2026-04-09T15:30:00.000Z" }
      )

      expect(filtered[:start_date]).to eq(Date.new(2026, 4, 9))
      expect(filtered[:end_date]).to eq(DateTime.new(2026, 4, 9, 15, 30))
    end

    it "drops impossible calendar dates and out-of-range times" do
      %w[2026-02-30 2026-02-29 2026-04-00 2026-04-09T24:00:00Z 2026-04-09T12:60Z 2026-04-09T12:00:60Z 2026-04-09T12:00+25:00].each do |value|
        filtered = described_class.filter_kit_and_globals(kit_name: "weekday_stacked", props: { "date" => value })

        expect(filtered).not_to have_key(:date), "expected #{value} to be dropped"
      end

      leap_day = described_class.filter_kit_and_globals(kit_name: "weekday_stacked", props: { "date" => "2024-02-29" })
      expect(leap_day[:date]).to eq(Date.new(2024, 2, 29))
    end

    it "leaves other strings as typed and drops invalid ISO dates" do
      filtered = described_class.filter_kit_and_globals(
        kit_name: "timestamp",
        props: { "timestamp" => "April 9, 2026", "text" => "2026-04-09" }
      )
      invalid = described_class.filter_kit_and_globals(
        kit_name: "date_stacked",
        props: { "date" => "2026-13-45" }
      )

      expect(filtered).to eq(timestamp: "April 9, 2026", text: "2026-04-09")
      expect(invalid).not_to have_key(:date)
    end
  end

  describe "Rails number props" do
    def filtered_home_id(value)
      described_class.filter_kit_and_globals(kit_name: "home_address_street", props: { "homeId" => value })
    end

    it "converts numeric strings for props typed string on React and number on Rails" do
      filtered = described_class.filter_kit_and_globals(
        kit_name: "home_address_street",
        props: { "homeId" => "8250263", "address" => "70 Prospect Ave", "zipcode" => "19382" }
      )

      expect(filtered).to eq(home_id: 8_250_263, address: "70 Prospect Ave", zipcode: "19382")
    end

    it "normalizes leading zeros as decimal, matching the code generator and NumberControl" do
      expect(filtered_home_id("010")).to eq(home_id: 10)
      expect(filtered_home_id("08")).to eq(home_id: 8)
      expect(filtered_home_id("0")).to eq(home_id: 0)
    end

    it "drops blank and non-numeric values so the optional prop falls back to nil" do
      ["", "  ", "H8250263"].each do |value|
        expect(filtered_home_id(value)).not_to have_key(:home_id)
      end
    end

    it "leaves props typed number on both platforms unchanged" do
      filtered = described_class.filter_kit_and_globals(kit_name: "button", props: { "count" => "5" })

      expect(filtered[:count]).to eq("5")
    end
  end

  describe "count props" do
    let(:limit_error) { Playground::PreviewLimits::LimitExceeded }

    it "keeps steps, stack and precision within the limit" do
      expect(described_class.filter_kit_and_globals(kit_name: "progress_pills", props: { "steps" => 100 })).to eq(steps: 100)
      expect(described_class.filter_kit_and_globals(kit_name: "skeleton_loading", props: { "stack" => "5" })).to eq(stack: "5")
    end

    it "rejects huge top-level numbers and numeric strings" do
      expect { described_class.filter_kit_and_globals(kit_name: "progress_pills", props: { "steps" => 10**12 }) }
        .to raise_error(limit_error)
      expect { described_class.filter_kit_and_globals(kit_name: "skeleton_loading", props: { "stack" => "999999999" }) }
        .to raise_error(limit_error)
      expect { described_class.filter_kit_and_globals(kit_name: "stat_value", props: { "precision" => 1e9 }) }
        .to raise_error(limit_error)
    end

    it "rejects huge nested numbers such as dashboard_value statValue precision" do
      props = { "statValue" => { "value" => 1, "precision" => 10**12 } }

      expect { described_class.filter_kit_and_globals(kit_name: "dashboard_value", props: props) }
        .to raise_error(limit_error)
    end

    it "rejects huge numbers in child props" do
      expect { described_class.filter_child_props(kit_name: "progress_pills", props: { steps: 10**12 }) }
        .to raise_error(limit_error)
    end
  end

  describe ".filter_kit_and_globals" do
    it "returns symbol-keyed plain hashes for nested request params" do
      params = ActiveSupport::HashWithIndifferentAccess.new(
        "user" => { "name" => "Ada Lovelace", "userId" => "42" }
      )

      filtered = described_class.filter_kit_and_globals(kit_name: "source", props: params)

      expect(filtered[:user]).to eq(name: "Ada Lovelace", user_id: "42")
      expect(filtered[:user]).not_to be_a(ActiveSupport::HashWithIndifferentAccess)
    end

    it "drops blocked keys inside nested hash props" do
      filtered = described_class.filter_kit_and_globals(
        kit_name: "table",
        props: {
          "titleProps" => { "size" => 3, "htmlOptions" => { "onclick" => "alert(1)" }, "data" => { "x" => "1" } },
          "cardProps" => { "padding" => "sm", "style" => "position: fixed" },
        }
      )

      expect(filtered[:title_props]).to eq(size: 3)
      expect(filtered[:card_props]).to eq(padding: "sm")
    end

    it "drops script and data URLs but keeps web, mail, phone, and relative links" do
      safe = %w[https://example.com/a /users #section mailto:a@example.com tel:5551234 users/1]
      unsafe = ["javascript:alert(1)", " JavaScript:alert(1)", "java\tscript:alert(1)", "data:text/html,<b>x</b>", "vbscript:x"]

      safe.each do |link|
        expect(described_class.filter_kit_and_globals(kit_name: "nav", props: { "link" => link })).to eq(link: link)
      end
      unsafe.each do |link|
        expect(described_class.filter_child_props(kit_name: "nav/item", props: { link: link, text: "x" })).to eq(text: "x")
      end
    end

    it "drops image URLs that could end Background's quoted CSS url()" do
      kept = described_class.filter_kit_and_globals(kit_name: "background", props: { "imageUrl" => "https://example.com/a.jpg?w=1&q=80" })
      dropped = ["x.jpg'); position: fixed; ('", 'x.jpg"', "x.jpg\\27", "x.jpg\n"].map do |url|
        described_class.filter_kit_and_globals(kit_name: "background", props: { "imageUrl" => url })
      end

      expect(kept).to eq(image_url: "https://example.com/a.jpg?w=1&q=80")
      expect(dropped).to all(eq({}))
    end

    it "drops CSS values that could end the inline style declaration" do
      kept = described_class.filter_kit_and_globals(
        kit_name: "background",
        props: { "customColor" => "rgba(29, 153, 168, 0.5)", "backgroundPosition" => "center right" }
      )
      dropped = described_class.filter_kit_and_globals(
        kit_name: "background",
        props: { "customColor" => "red; position: fixed", "backgroundPosition" => "0 0'); x: y" }
      )

      expect(kept).to eq(custom_color: "rgba(29, 153, 168, 0.5)", background_position: "center right")
      expect(dropped).to eq({})
    end

    it "drops size values that could end Popover and Tooltip inline styles" do
      kept = described_class.filter_kit_and_globals(kit_name: "popover", props: { "maxHeight" => "150px", "zIndex" => "3" })
      dropped = described_class.filter_kit_and_globals(kit_name: "tooltip", props: { "width" => "10px; background: url(x)" })

      expect(kept).to eq(max_height: "150px", z_index: "3")
      expect(dropped).to eq({})
    end

    it "keeps only plain ids where kit JS builds an id selector" do
      kept = described_class.filter_kit_and_globals(kit_name: "popover", props: { "tooltipId" => "tip-1", "triggerElementId" => "trigger_1" })
      dropped = described_class.filter_kit_and_globals(kit_name: "copy_button", props: { "from" => "a, body" })

      expect(kept).to eq(tooltip_id: "tip-1", trigger_element_id: "trigger_1")
      expect(dropped).to eq({})
      expect(described_class.filter_child_props(kit_name: "collapsible/collapsible_content", props: { id: "content-1" })).to eq(id: "content-1")
      expect(described_class.filter_child_props(kit_name: "collapsible/collapsible_content", props: { id: "x, body" })).to eq({})
    end

    it "keeps one #id or .class selector for Tooltip and Popover selector props" do
      ["#trigger", ".trigger-class"].each do |selector|
        expect(described_class.filter_kit_and_globals(kit_name: "tooltip", props: { "triggerElementSelector" => selector }))
          .to eq(trigger_element_selector: selector)
      end
      %w[body parent #popover-root].each do |target|
        expect(described_class.filter_kit_and_globals(kit_name: "popover", props: { "appendTo" => target })).to eq(append_to: target)
      end
      ["a", "#a, body", "[data-x]", "body > nav"].each do |selector|
        expect(described_class.filter_kit_and_globals(kit_name: "tooltip", props: { "triggerElementSelector" => selector })).to eq({})
        expect(described_class.filter_kit_and_globals(kit_name: "popover", props: { "appendTo" => selector })).to eq({})
      end
    end

    it "checks selector and tag keys nested in hash props, but keeps nested data ids" do
      tree = [{ "id" => "1", "label" => "Team", "appendTo" => "body > nav", "triggerElementSelector" => "#ok", "tag" => "script" }]
      filtered = described_class.filter_kit_and_globals(kit_name: "multi_level_select", props: { "treeData" => tree })

      expect(filtered[:tree_data]).to eq([{ id: "1", label: "Team", trigger_element_selector: "#ok" }])
    end

    it "keeps only known tag names on child kits" do
      expect(described_class.filter_child_props(kit_name: "draggable/draggable_item", props: { tag: "li" })).to eq(tag: "li")
      ["script", "img src=x onerror=alert(1)", "iframe"].each do |tag|
        expect(described_class.filter_child_props(kit_name: "draggable/draggable_container", props: { tag: tag })).to eq({})
      end
    end

    it "keeps an Overlay layout with one known direction and size" do
      [{ "bottom" => "full" }, { "x" => "xl" }, { "y" => "50%" }].each do |layout|
        expect(described_class.filter_kit_and_globals(kit_name: "overlay", props: { "layout" => layout })[:layout]).to be_present
      end
      [{ "bottom" => "10%) , url(x" }, { "x" => "xl", "y" => "xl" }, { "middle" => "full" }, "bottom"].each do |layout|
        expect(described_class.filter_kit_and_globals(kit_name: "overlay", props: { "layout" => layout })).to eq({})
      end
    end

    it "drops path-like values on any icon-named prop, including icon_right and icon_left" do
      kept = described_class.filter_kit_and_globals(kit_name: "link", props: { "iconRight" => "arrow-right", "text" => "x" })
      link = described_class.filter_kit_and_globals(kit_name: "link", props: { "iconRight" => "../../x.svg", "text" => "x" })
      nav_item = described_class.filter_child_props(kit_name: "nav/item", props: { "iconLeft" => "/tmp/x.svg", "text" => "x" })

      expect(kept).to eq(icon_right: "arrow-right", text: "x")
      expect(link).to eq(text: "x")
      expect(nav_item).to eq(text: "x")
    end

    it "drops path-like icon values inside nested hashes and arrays" do
      filtered = described_class.filter_kit_and_globals(
        kit_name: "table",
        props: {
          "titleProps" => { "size" => 3, "icon" => "/tmp/x.svg", "items" => [{ "customIcon" => "x.svg", "iconLeft" => "user" }] },
          "cardProps" => { "padding" => "sm", "icon" => [["../x.svg"]] },
        }
      )

      expect(filtered[:title_props]).to eq(size: 3, items: [{ icon_left: "user" }])
      expect(filtered[:card_props]).to eq(padding: "sm")
    end

    it "drops a Rich Text Editor value with markup under any key spelling, including for child kits" do
      root = described_class.filter_kit_and_globals(
        kit_name: "rich_text_editor",
        props: { "Value" => "<b>x</b>", "label" => "Notes" }
      )
      child = described_class.filter_child_props(kit_name: "rich_text_editor", props: { "value" => "<img src=x>" })

      expect(root).to eq(label: "Notes")
      expect(child).not_to have_key(:value)
    end

    it "keeps a plain id, which kit schemas do not list, and drops any other" do
      ids = ["phone-number", "phone number", "a\"] *"].map do |id|
        described_class.filter_kit_and_globals(kit_name: "phone_number_input", props: { "id" => id })
      end

      expect(ids).to eq([{ id: "phone-number" }, {}, {}])
    end

    it "drops inline handlers and free-form attributes on Select and Textarea" do
      select = described_class.filter_kit_and_globals(
        kit_name: "select",
        props: { "name" => "genre", "onchange" => "alert(1)", "attributes" => { "onfocus" => "alert(1)" } }
      )
      textarea = described_class.filter_child_props(kit_name: "textarea", props: { name: "notes", onkeyup: "alert(1)" })

      expect(select).to eq(name: "genre")
      expect(textarea).to eq(name: "notes")
    end

    it "keeps only plain form attributes in input_options" do
      filtered = described_class.filter_kit_and_globals(
        kit_name: "checkbox",
        props: {
          "inputOptions" => {
            "name" => "terms",
            "value" => "accepted",
            "required" => true,
            "onfocus" => "alert(1)",
            "autofocus" => true,
            "formaction" => "https://example.com",
            "title" => { "nested" => true },
          },
        }
      )

      expect(filtered).to eq(input_options: { name: "terms", value: "accepted", required: true })
    end

    it "drops an input_options id that is not a plain element id" do
      filtered = described_class.filter_kit_and_globals(
        kit_name: "rich_text_editor",
        props: { "inputOptions" => { "id" => "notes\"] *", "name" => "notes" } }
      )

      expect(filtered).to eq(input_options: { name: "notes" })
    end

    it "filters input_options nested in other hash props, and drops non-hash input_options" do
      nested = described_class.filter_kit_and_globals(
        kit_name: "multi_level_select",
        props: { "treeData" => [{ "id" => "1", "inputOptions" => { "name" => "team", "onclick" => "x" } }] }
      )
      non_hash = described_class.filter_kit_and_globals(kit_name: "text_input", props: { "inputOptions" => "onfocus=alert(1)" })

      expect(nested[:tree_data]).to eq([{ id: "1", input_options: { name: "team" } }])
      expect(non_hash).to eq({})
    end
  end

  describe "chart options" do
    def chart_options(options, kit_name: "pb_bar_graph")
      described_class.filter_kit_and_globals(kit_name: kit_name, props: { "options" => options })[:options]
    end

    it "keeps Highcharts keys as written, including data and style" do
      options = {
        "xAxis" => { "categories" => %w[Jan Feb] },
        "plotOptions" => { "column" => { "stacking" => "normal" } },
        "title" => { "text" => "Sales", "style" => { "fontSize" => "16px" } },
        "series" => [{ "name" => "Installation", "data" => [1475, nil, 3000] }],
      }

      expect(chart_options(options)).to eq(options)
      expect(chart_options({ "pane" => { "startAngle" => 0 } }, kit_name: "pb_gauge_chart")).to eq("pane" => { "startAngle" => 0 })
    end

    it "drops events, formatters, useHTML, renderTo, credits, and prototype keys at any depth" do
      options = {
        "credits" => { "enabled" => true },
        "chart" => { "events" => { "load" => "x" }, "renderTo" => "main-nav", "height" => 300 },
        "tooltip" => { "useHTML" => true, "pointFormatter" => "x", "valueSuffix" => " units" },
        "series" => [{ "data" => [1], "dataLabels" => { "formatter" => "x" }, "__proto__" => { "x" => 1 } }],
      }

      expect(chart_options(options)).to eq(
        "chart" => { "height" => 300 },
        "tooltip" => { "valueSuffix" => " units" },
        "series" => [{ "data" => [1], "dataLabels" => {} }]
      )
    end

    it "renames series keys entries that map data onto a blocked option" do
      options = {
        "series" => [
          { "keys" => %w[y dataLabels.useHTML], "data" => [[1, true]] },
          { "keys" => ["y", ["useHTML"]], "data" => [[1, true]] },
          { "keys" => %w[x y name], "data" => [[0, 1, "a"]] },
        ],
      }

      expect(chart_options(options)).to eq(
        "series" => [
          { "keys" => %w[y pbIgnored], "data" => [[1, true]] },
          { "keys" => %w[y pbIgnored], "data" => [[1, true]] },
          { "keys" => %w[x y name], "data" => [[0, 1, "a"]] },
        ]
      )
    end

    it "still snake_cases nested keys for props that are not chart options" do
      filtered = described_class.filter_kit_and_globals(kit_name: "table", props: { "titleProps" => { "fontSize" => "x" } })

      expect(filtered[:title_props]).to eq(font_size: "x")
    end
  end
end
