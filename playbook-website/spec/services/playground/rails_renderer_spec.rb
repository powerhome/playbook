# frozen_string_literal: true

require "rails_helper"

RSpec.describe Playground::RailsRenderer do
  # A routed preview request, like the real endpoint: Pagination page links call url_for.
  let(:controller) do
    PlaygroundController.new.tap do |c|
      c.request = ActionDispatch::TestRequest.create
      c.request.path_parameters = { controller: "playground", action: "preview", name: "pagination" }
    end
  end
  let(:view_context) { controller.view_context }

  describe "#render" do
    it "renders a button with snake_case props" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "button",
        props: {
          "text" => "Click Me",
          "variant" => "primary",
          "fullWidth" => true,
        }
      ).render

      expect(result[:error]).to be_nil
      expect(result[:html]).to include("Click Me")
      expect(result[:html]).to include("pb_button")
    end

    it "rejects kits outside the POC allowlist" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "full_screen",
        props: {}
      ).render

      expect(result[:html]).to be_nil
      expect(result[:error]).to eq(Playground::PreviewLimits::CLIENT_ERROR)
    end

    it "returns a generic error for invalid prop values" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "button",
        props: {
          "variant" => "not-a-real-variant",
        }
      ).render

      expect(result[:html]).to be_nil
      expect(result[:error]).to eq(Playground::PreviewLimits::CLIENT_ERROR)
    end

    it "renders a leading-zero home ID as the normalized number" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "home_address_street",
        props: { "address" => "70 Prospect Ave", "homeId" => "010" }
      ).render

      expect(result[:error]).to be_nil
      expect(result[:html]).to include("<span>H#10</span>")
    end

    it "renders without a home ID when the value is not a number" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "home_address_street",
        props: { "address" => "70 Prospect Ave", "homeId" => "H8250263" }
      ).render

      expect(result[:error]).to be_nil
      expect(result[:html]).to include("70 Prospect Ave")
      expect(result[:html]).not_to include("home-hashtag")
    end

    it "rejects oversized children" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "card",
        props: {},
        children: "x" * (Playground::PreviewLimits::MAX_CHILDREN_BYTES + 1),
        structure_mode: "simple"
      ).render

      expect(result[:html]).to be_nil
      expect(result[:error]).to eq(Playground::PreviewLimits::CLIENT_LIMIT_ERROR)
    end

    it "rejects props nested beyond the depth limit" do
      nested = { "a" => "leaf" }
      (Playground::PreviewLimits::MAX_HASH_DEPTH + 2).times do
        nested = { "wrap" => nested }
      end

      result = described_class.new(
        view_context: view_context,
        kit_name: "button",
        props: nested
      ).render

      expect(result[:html]).to be_nil
      expect(result[:error]).to eq(Playground::PreviewLimits::CLIENT_LIMIT_ERROR)
    end

    it "rejects a filter preview whose array props exceed the element limit" do
      oversized = Array.new(Playground::PreviewLimits::MAX_COLLECTION_ELEMENTS + 1) { |i| { "name" => "f#{i}", "value" => "v" } }

      result = described_class.new(
        view_context: view_context,
        kit_name: "filter",
        props: { "filters" => oversized, "sortMenu" => [{ "item" => "Name", "link" => "?q=name", "active" => true }] }
      ).render

      expect(result[:html]).to be_nil
      expect(result[:error]).to eq(Playground::PreviewLimits::CLIENT_LIMIT_ERROR)
    end

    it "drops unknown props and html_options instead of forwarding them to the kit" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "button",
        props: {
          "text" => "Safe",
          "notARealProp" => "ignore-me",
          "htmlOptions" => { "onmouseover" => "alert(document.cookie)" },
        }
      ).render

      expect(result[:error]).to be_nil
      expect(result[:html]).to include("Safe")
      expect(result[:html]).not_to include("onmouseover")
      expect(result[:html]).not_to include("alert(document.cookie)")
      expect(result[:html]).not_to include("ignore-me")
    end

    it "filters dangerous props on nested JSX children" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "flex",
        props: { "orientation" => "row" },
        children: '<Button text="Child" htmlOptions="ignored" />'
      ).render

      expect(result[:error]).to be_nil
      expect(result[:html]).to include("Child")
      expect(result[:html]).to include("pb_button")
      expect(result[:html]).not_to include("htmlOptions")
      expect(result[:html]).not_to include("ignored")
    end

    it "renders flex children with JSX Caption components" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "flex",
        props: {
          "orientation" => "row",
        },
        children: "<Caption text=\"A\" />\n<Caption text=\"B\" />\n<Caption text=\"C\" />"
      ).render

      expect(result[:error]).to be_nil
      expect(result[:html]).to include("A")
      expect(result[:html]).to include("B")
      expect(result[:html]).to include("C")
      expect(result[:html]).to include("pb_caption_kit")
    end

    it "escapes raw HTML in plain block children" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "card",
        props: {},
        children: "<b>test</b>",
        structure_mode: "simple"
      ).render

      expect(result[:error]).to be_nil
      expect(result[:html]).to include("&lt;b&gt;test&lt;/b&gt;")
      expect(result[:html]).not_to include("<b>test</b>")
    end

    it "does not treat script tags in plain children as executable HTML" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "card",
        props: {},
        children: '<script>alert("x")</script>',
        structure_mode: "simple"
      ).render

      expect(result[:error]).to be_nil
      expect(result[:html]).not_to include("<script>")
      expect(result[:html]).to include("&lt;script&gt;")
    end

    it "rejects non-allowlisted kits nested in ERB children" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "flex",
        props: {},
        children: '<%= pb_rails("advanced_table") %>',
        structure_mode: "basic"
      ).render

      expect(result[:error]).to be_nil
      # Disallowed kit is not rendered; children fall back to escaped plain text.
      expect(result[:html].to_s).not_to include("pb_advanced_table")
      expect(result[:html].to_s).to include("&lt;%=")
      expect(result[:html].to_s).not_to include("<script>")
    end

    it "rejects compound child kit paths that are not explicitly allowlisted" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "flex",
        props: {},
        children: '<%= pb_rails("dialog/not_a_real_part") %>',
        structure_mode: "basic"
      ).render

      expect(result[:error]).to be_nil
      expect(result[:html].to_s).to include("&lt;%=")
      expect(Playground::RailsPlaygroundKits.allowed_child_kit?("dialog/dialog_header")).to be(true)
      expect(Playground::RailsPlaygroundKits.allowed_child_kit?("dialog/not_a_real_part")).to be(false)
      expect(Playground::RailsPlaygroundKits.allowed_child_kit?("flex/flex_item")).to be(true)
    end

    it "escapes leading text before pb_rails without dropping the following kit" do
      # Covered with a stubbed view_context in erb_children_renderer_spec (sibling parsing).
      # Integration path can hit cookie_jar when ApplicationController has no request.
      children = 'NOTE <%= pb_rails("caption", props: { text: "Hi" }) %>'
      segments = Playground::ErbChildrenRenderer.new(view_context: view_context)
                                                .send(:parse_segments, children)

      expect(segments.first[:text]).to eq("NOTE")
      expect(segments.last[:kit]).to eq("caption")
      expect(segments.last[:props][:text]).to eq("Hi")
    end

    it "still parses ERB children when pb_rails is at the start" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "flex",
        props: {},
        children: '<%= pb_rails("caption", props: { text: "Hi" }) %>',
        structure_mode: "basic"
      ).render

      expect(result[:error]).to be_nil
      expect(result[:html].to_s).to include("Hi")
      expect(result[:html].to_s).to include("pb_caption_kit")
    end

    it "escapes raw HTML inside controlled flex item children" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "flex",
        props: { "FlexItem:grow" => true },
        children: "{'<script>alert(1)</script>'}",
        structure_mode: "controlled_flex_item"
      ).render

      expect(result[:error]).to be_nil
      expect(result[:html]).not_to include("<script>")
      expect(result[:html]).to include("&lt;script&gt;")
      expect(result[:html]).to include("pb_flex_item_kit_grow")
    end

    it "centers empty_state inside a flex wrapper like the Rails docs example" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "empty_state",
        props: { "header" => "Nothing here", "image" => "default" }
      ).render

      expect(result[:error]).to be_nil
      expect(result[:html]).to match(/\A\s*<div class="pb_flex_kit[^"]*justify_content_center[^"]*">\s*<div class="pb_empty_state_kit"/)
    end

    it "applies ProgressStepItem panel props to the first step in progress_step_item_props mode" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "progress_step",
        props: {
          "variant" => "tracker",
          "ProgressStepItem:status" => "active",
          "ProgressStepItem:icon" => "exclamation-triangle",
        },
        children: "Review",
        structure_mode: "progress_step_item_props"
      ).render

      expect(result[:error]).to be_nil
      expect(result[:html]).to include("Review", "Approve", "Publish")
      expect(result[:html]).to match(/\A<ul[^>]*>\s*<li class="pb_progress_step_item_active">/)
      expect(result[:html]).to include('<li class="pb_progress_step_item_active">', '<li class="pb_progress_step_item_inactive">')
    end

    it "renders progress_simple from React's string percent presets" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "progress_simple",
        props: { "percent" => "50" }
      ).render

      expect(result[:error]).to be_nil
      expect(result[:html]).to include("width:50%;")
    end

    it "renders ProgressStepItem children inside progress_step" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "progress_step",
        props: {},
        children: '<ProgressStepItem status="complete">Step 1</ProgressStepItem><ProgressStepItem status="active">Step 2</ProgressStepItem>'
      ).render

      expect(result[:error]).to be_nil
      expect(result[:html]).to include("pb_progress_step_item_complete", "pb_progress_step_item_active", "Step 2")
      expect(Playground::RailsPlaygroundKits.allowed_child_kit?("progress_step/progress_step_item")).to be(true)
    end

    it "renders compound card structure for header_body mode" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "card",
        props: {
          "headerColor" => "category_1",
          "headerColorStriped" => false,
        },
        children: "Body content here",
        structure_mode: "header_body"
      ).render

      expect(result[:error]).to be_nil
      expect(result[:html]).to include("Header title")
      expect(result[:html]).to include("Body content here")
      expect(result[:html]).to include("pb_card_header_kit")
      expect(result[:html]).to include("pb_card_body_kit")
    end

    it "renders compound card structure with footer for full mode" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "card",
        props: {
          "headerColor" => "success",
        },
        children: "Body content here",
        structure_mode: "full"
      ).render

      expect(result[:error]).to be_nil
      expect(result[:html]).to include("Header title")
      expect(result[:html]).to include("Body content here")
      expect(result[:html]).to include("Action")
    end

    it "drops URL and path-like icon sources to avoid SSRF" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "icon",
        props: {
          "icon" => "user",
          "customIcon" => "http://169.254.169.254/latest/meta-data/x.svg",
        }
      ).render

      expect(result[:error]).to be_nil
      expect(result[:html]).to include("pb_icon")
      expect(result[:html]).not_to include("169.254.169.254")
      expect(result[:html]).not_to include("meta-data")
    end

    it "still allows plain icon names" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "icon",
        props: { "icon" => "user" }
      ).render

      expect(result[:error]).to be_nil
      expect(result[:html]).to include("pb_icon")
    end

    it "drops unsafe customIcon on nested Icon children" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "flex",
        props: { "orientation" => "row" },
        children: '<Icon customIcon="http://127.0.0.1/secret.svg" icon="user" />'
      ).render

      expect(result[:error]).to be_nil
      expect(result[:html]).not_to include("127.0.0.1")
      expect(result[:html]).not_to include("secret.svg")
    end

    it "drops image on_error so the preview never renders an inline handler" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "image",
        props: { "url" => "https://example.invalid/missing.jpg", "onError" => "alert(1)" }
      ).render

      expect(result[:error]).to be_nil
      expect(result[:html]).to include("pb_image_kit")
      expect(result[:html]).not_to include("onerror")
    end
  end

  describe "pagination" do
    it "builds the will_paginate collection from current and total and ignores a sent model" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "pagination",
        props: { "current" => 3, "total" => 5, "model" => "not a collection" },
        global_props: { "marginTop" => "sm" }
      ).render

      expect(result[:error]).to be_nil
      expect(result[:html]).to include("pb_paginate", "mt_sm", "of 5")
      expect(result[:html]).to match(%r{<li class="pagination-number active"><span>3</span>})
    end

    it "clamps the page count and keeps the mobile menu to the desktop pages" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "pagination",
        props: { "current" => 9999, "total" => 10_000_000 }
      ).render

      expect(result[:html]).to include("of #{described_class::MAX_PAGINATION_PAGES}")
      expect(result[:html].scan("pagination-dropdown-option").size).to eq(result[:html].scan("pagination-number").size)
    end

    it "cannot be nested as a child kit" do
      expect(Playground::RailsPlaygroundKits.allowed_child_kit?("pagination")).to be(false)
    end
  end

  describe "advanced table" do
    def render_advanced_table(props = {}, data_preset: "default")
      described_class.new(
        view_context: view_context,
        kit_name: "advanced_table",
        props: { "columnDefinitions" => column_definitions }.merge(props),
        data_preset: data_preset
      ).render
    end

    let(:config) { JSON.parse(Playbook.kit_path("advanced_table", "docs", "_playground.json").read) }
    let(:column_definitions) { config.dig("dataPresets", "presets", "default", "columnDefinitions") }

    it "renders the data preset rows from the server and ignores sent rows" do
      result = render_advanced_table({ "tableData" => [{ "year" => "<b>sent</b>" }] })

      expect(result[:error]).to be_nil
      expect(result[:html]).to include("pb_advanced_table", "New Enrollments", "2021", %(id="#{described_class::ADVANCED_TABLE_ID}"))
      expect(result[:html]).not_to include("sent")
    end

    it "renders nested rows through cellAccessors" do
      result = render_advanced_table

      expect(result[:html]).to include("Q1", "January")
    end

    it "renders an edited column label" do
      columns = column_definitions.map { |column| column["accessor"] == "newEnrollments" ? column.merge("label" => "Enrolled") : column }
      result = render_advanced_table({ "columnDefinitions" => columns })

      expect(result[:html]).to include("Enrolled")
      expect(result[:html]).not_to include("New Enrollments")
    end

    it "uses the preset rows for other data presets and falls back for unknown keys" do
      flat = render_advanced_table(data_preset: "flat_no_subrows")
      unknown = render_advanced_table(data_preset: "../../secrets")

      expect(flat[:error]).to be_nil
      expect(flat[:html]).not_to include("Q1")
      expect(unknown[:error]).to be_nil
      expect(unknown[:html]).to include("Q1")
    end

    it "falls back to the preset columns when none are sent" do
      result = render_advanced_table({ "columnDefinitions" => [] }, data_preset: "grouped_headers")

      expect(result[:error]).to be_nil
      expect(result[:html]).to include("Enrollment Data", "New Enrollments")
    end

    it "drops custom renderers and style values that could break out of inline CSS" do
      columns = column_definitions.map(&:dup)
      columns[1] = columns[1].merge(
        "customRenderer" => "system('id')",
        "columnStyling" => { "cellBackgroundColor" => "red; position: fixed", "headerBackgroundColor" => "category_1" }
      )
      result = render_advanced_table({
                                       "columnDefinitions" => columns,
                                       "rowStyling" => [{ "rowId" => "1", "backgroundColor" => "blue; inset: 0" }],
                                     })

      expect(result[:error]).to be_nil
      expect(result[:html]).not_to include("position: fixed", "inset: 0")
      expect(result[:html]).to include("New Enrollments")
    end

    it "keeps sort menu links on the page" do
      columns = column_definitions.map(&:dup)
      columns[1] = columns[1].merge("sort_menu" => [{ "item" => "New", "link" => "javascript:alert(1)", "active" => false, "direction" => "asc" }])
      columns[2] = columns[2].merge("sort_menu" => [{ "item" => "Meetings", "link" => "#sorted", "active" => false, "direction" => "asc" }])
      result = render_advanced_table({ "columnDefinitions" => columns })

      expect(result[:error]).to be_nil
      expect(result[:html]).not_to include("javascript:")
      expect(result[:html]).to include('href="#"', 'href="#sorted"')
    end

    it "adds example action buttons only while the action bar shows" do
      buttons = %w[export-selected-rows-btn delete-selected-rows-btn]

      selectable = render_advanced_table({ "selectableRows" => true }, data_preset: "with_ids")
      expect(selectable[:html]).to include("row-selection-actions-card", *buttons)

      hidden = render_advanced_table({ "selectableRows" => true, "showActionsBar" => false }, data_preset: "with_ids")
      expect(hidden[:html]).not_to include("row-selection-actions-card")
      expect(hidden[:html]).not_to include(buttons.first)

      sent = render_advanced_table({ "selectableRows" => true, "actions" => ["sent action"] }, data_preset: "with_ids")
      expect(sent[:html]).not_to include("sent action")
    end

    it "ignores an empty sort menu" do
      columns = column_definitions.map(&:dup)
      columns[1] = columns[1].merge("sort_menu" => [])
      result = render_advanced_table({ "columnDefinitions" => columns })

      expect(result[:error]).to be_nil
      expect(result[:html]).to include("New Enrollments")
    end

    it "renders every Rails preset and Rails data preset" do
      presets = config["presets"].select { |preset| preset["platforms"]&.include?("rails") }
      expect(presets).not_to be_empty

      presets.each do |preset|
        # Like the client: the preset's data preset columns plus its props.
        columns = config.dig("dataPresets", "presets", preset["dataPreset"], "columnDefinitions")
        props = preset.fetch("props", {}).merge("columnDefinitions" => columns)
        result = render_advanced_table(props, data_preset: preset["dataPreset"])
        expect(result[:error]).to be_nil, "#{preset['name']}: #{result[:error]}"
      end

      config.dig("dataPresets", "presets").each do |key, data|
        next if data["platforms"] && !data["platforms"].include?("rails")

        result = render_advanced_table({ "columnDefinitions" => data["columnDefinitions"] }, data_preset: key)
        expect(result[:error]).to be_nil, "#{key}: #{result[:error]}"
      end
    end

    it "cannot be nested as a child kit" do
      expect(Playground::RailsPlaygroundKits.allowed_child_kit?("advanced_table")).to be(false)
    end
  end

  describe "background" do
    it "drops an image URL that would break out of the CSS url()" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "background",
        props: { "imageUrl" => "https://example.com/a.jpg'); position: fixed; inset: 0; ('" }
      ).render

      expect(result[:error]).to be_nil
      expect(result[:html]).not_to include("background-image")
      expect(result[:html]).not_to include("position: fixed")
    end
  end

  describe "date picker" do
    def render_date_picker(props)
      described_class.new(view_context: view_context, kit_name: "date_picker", props: props).render
    end

    it "passes the kit's flatpickr config as JSON data for the playground to start" do
      result = render_date_picker("pickerId" => "playground-date-picker", "label" => "Event date", "selectionType" => "month")

      expect(result[:error]).to be_nil
      wrapper = Nokogiri::HTML.fragment(result[:html]).at_css("[data-rails-playground-date-picker]")
      config = JSON.parse(wrapper["data-rails-playground-date-picker"])
      expect(config).to include("pickerId" => "playground-date-picker", "selectionType" => "month")
      expect(wrapper.at_css("input#playground-date-picker")).to be_present
    end

    it "keeps typed values inside the escaped data attribute" do
      result = render_date_picker("pickerId" => "playground-date-picker", "placeholder" => %("><img src=x onerror=alert(1)>))

      wrapper = Nokogiri::HTML.fragment(result[:html]).at_css("[data-rails-playground-date-picker]")
      expect(wrapper.attributes.keys).to eq(["data-rails-playground-date-picker"])
      expect(wrapper.css("img")).to be_empty
    end

    it "only passes config keys a single preview needs" do
      result = render_date_picker(
        "pickerId" => "playground-date-picker",
        "selectionType" => "quickpick",
        "customQuickPickDates" => { "dates" => [{ "label" => "<img src=x onerror=alert(1)>", "value" => 1, "timePeriod" => "days" }] },
        "positionElement" => "body",
        "controlsStartId" => "other-picker",
        "syncEndWith" => "other-picker",
        "yearRange" => ["<b>1900</b>", 2100]
      )

      wrapper = Nokogiri::HTML.fragment(result[:html]).at_css("[data-rails-playground-date-picker]")
      config = JSON.parse(wrapper["data-rails-playground-date-picker"])
      expect(config.keys).to all(be_in(described_class::DATE_PICKER_CONFIG_KEYS))
      expect(config).not_to include("customQuickPickDates", "positionElement", "controlsStartId", "syncEndWith")
      expect(config).to include("selectionType" => "quickpick", "yearRange" => [1900, 2100], "plugins" => false)
    end

    it "skips the flatpickr config when picker_id is not a plain id" do
      result = render_date_picker("pickerId" => %(x"><img src=x onerror=alert(1)>), "label" => "Event date")

      expect(result[:error]).to be_nil
      fragment = Nokogiri::HTML.fragment(result[:html])
      expect(fragment.at_css("[data-rails-playground-date-picker]")).to be_nil
      expect(fragment.css("img")).to be_empty
    end
  end

  describe "file upload" do
    it "writes only allowed input_options onto the file input" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "file_upload",
        props: { "inputOptions" => { "multiple" => true, "name" => "documents[]", "onfocus" => "alert(1)", "autofocus" => true } }
      ).render

      expect(result[:error]).to be_nil
      input = Nokogiri::HTML.fragment(result[:html]).at_css("input[type=file]")
      expect(input["name"]).to eq("documents[]")
      expect(input["multiple"]).to be_present
      expect(input.attributes.keys).not_to include("onfocus", "autofocus")
    end
  end

  describe "input_options on child kits" do
    it "keeps allowed attributes from ERB children, which parse to symbol keys" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "card",
        children: '<%= pb_rails("text_input", props: { input_options: { name: "email", onfocus: "alert(1)" } }) %>'
      ).render

      expect(result[:error]).to be_nil
      input = Nokogiri::HTML.fragment(result[:html]).at_css("input")
      expect(input["name"]).to eq("email")
      expect(input.attributes.keys).not_to include("onfocus")
    end
  end

  describe "rich text editor" do
    def render_rich_text_editor(props)
      described_class.new(view_context: view_context, kit_name: "rich_text_editor", props: props).render
    end

    it "loads plain text values into the editor" do
      result = render_rich_text_editor("label" => "Notes", "value" => "Tom & Jerry")

      expect(result[:error]).to be_nil
      editor = Nokogiri::HTML.fragment(result[:html]).at_css("[data-pb-rte-tiptap]")
      expect(editor["data-initial-html"]).to eq("<p>Tom & Jerry</p>")
    end

    it "leaves out values with markup" do
      result = render_rich_text_editor("label" => "Notes", "value" => %(Hi <img src=x onerror=alert(1)>))

      expect(result[:error]).to be_nil
      fragment = Nokogiri::HTML.fragment(result[:html])
      expect(fragment.at_css("[data-pb-rte-tiptap]")["data-initial-html"]).to eq("<p></p>")
      expect(fragment.css("img")).to be_empty
      expect(result[:html]).not_to include("onerror")
    end

    it "leaves out values with markup when the editor is a child kit" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "card",
        children: '<%= pb_rails("rich_text_editor", props: { value: "<img src=x onerror=alert(1)>" }) %>'
      ).render

      expect(result[:error]).to be_nil
      fragment = Nokogiri::HTML.fragment(result[:html])
      expect(fragment.at_css("[data-pb-rte-tiptap]")["data-initial-html"]).to eq("<p></p>")
      expect(result[:html]).not_to include("onerror")
    end
  end

  describe "date props" do
    it "parses ISO strings for Props::Date kits" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "date_range_stacked",
        props: { "startDate" => "2019-06-18", "endDate" => "2020-03-20T15:30:00.000Z" }
      ).render

      expect(result[:error]).to be_nil
      expect(result[:html]).to include("JUN", "2019", "MAR", "2020")
    end

    it "drops an invalid date so the kit falls back to its default" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "weekday_stacked",
        props: { "date" => "2026-13-45" }
      ).render

      expect(result[:html]).to be_present
    end
  end

  describe "chart kits" do
    it "renders a React mount point whose options keep Highcharts keys" do
      result = described_class.new(
        view_context: view_context,
        kit_name: "pb_bar_graph",
        props: {
          "options" => {
            "xAxis" => { "categories" => %w[Jan Feb] },
            "series" => [{ "name" => "Installation", "data" => [1475, 200] }],
            "tooltip" => { "useHTML" => true },
          },
        },
        global_props: { "marginBottom" => "md" }
      ).render

      mount_point = Nokogiri::HTML.fragment(result[:html]).at_css("[data-pb-react-component='PbBarGraph']")
      react_props = JSON.parse(mount_point["data-pb-react-props"])

      expect(result[:error]).to be_nil
      expect(react_props["options"]).to eq(
        "xAxis" => { "categories" => %w[Jan Feb] },
        "series" => [{ "name" => "Installation", "data" => [1475, 200] }],
        "tooltip" => {}
      )
      expect(react_props["className"]).to include("mb_md")
    end
  end

  describe "trigger ids" do
    it "points Popover at its own trigger whatever ids are sent" do
      html = described_class.new(
        view_context: view_context,
        kit_name: "popover",
        props: { "position" => "top", "triggerElementId" => "main-nav", "tooltipId" => "other" },
        children: "Popover content"
      ).render[:html]

      expect(html).to include(%(id="#{described_class::POPOVER_TRIGGER_ID}"))
      expect(html).to include(%(data-pb-popover-trigger-element-id="#{described_class::POPOVER_TRIGGER_ID}"))
      expect(html).to include(%(data-pb-popover-tooltip-id="#{described_class::POPOVER_TOOLTIP_ID}"))
      expect(html).not_to include("main-nav")
    end

    it "points Tooltip at its own trigger and labels it for the open method" do
      html = described_class.new(
        view_context: view_context,
        kit_name: "tooltip",
        props: { "triggerElementSelector" => "a", "triggerElementId" => "main-nav", "useClickToOpen" => true },
        children: "Tooltip content"
      ).render[:html]

      expect(html).to include(%(data-pb-tooltip-trigger-element-selector="##{described_class::TOOLTIP_TRIGGER_ID}"))
      expect(html).to include(%(id="#{described_class::TOOLTIP_ID}"))
      expect(html).to include("Click here")
      expect(html).not_to include("main-nav")
    end

    it "gives Copy Button an id for its tooltip and leaves out from" do
      html = described_class.new(
        view_context: view_context,
        kit_name: "copy_button",
        props: { "value" => "Copied text", "from" => "secret" }
      ).render[:html]

      expect(html).to include(%(id="#{described_class::COPY_BUTTON_ID}"))
      expect(html).to include(%(data-pb-tooltip-trigger-element-selector="##{described_class::COPY_BUTTON_ID}"))
      expect(html).not_to include("data-from")
    end
  end

  describe "form inputs" do
    it "marks the selected and disabled Select options" do
      html = described_class.new(
        view_context: view_context,
        kit_name: "select",
        props: {
          "id" => "select-country",
          "label" => "Country",
          "name" => "country",
          "options" => [
            { "value" => "us", "value_text" => "United States", "selected" => true },
            { "value" => "ca", "value_text" => "Canada", "disabled" => true },
          ],
        }
      ).render[:html]
      select = Nokogiri::HTML.fragment(html).at_css("select#select-country[name=country]")

      expect(select.at_css("option[selected]").text).to eq("United States")
      expect(select.at_css("option[disabled]").text).to eq("Canada")
    end

    it "renders Selectable List items with their form attributes" do
      html = described_class.new(
        view_context: view_context,
        kit_name: "selectable_list",
        props: {
          "variant" => "radio",
          "items" => [
            { "text" => "Small", "input_options" => { "name" => "size", "value" => "small", "onclick" => "alert(1)" } },
            { "text" => "Large", "checked" => true, "input_options" => { "name" => "size", "value" => "large" } },
          ],
        }
      ).render[:html]
      inputs = Nokogiri::HTML.fragment(html).css("li input[type=radio][name=size]")

      expect(inputs.map { |input| input["value"] }).to eq(%w[small large])
      expect(inputs.map { |input| input.key?("checked") }).to eq([false, true])
      expect(html).not_to include("onclick")
    end

    it "leaves inline handlers out of form kits nested in Form Group" do
      html = described_class.new(
        view_context: view_context,
        kit_name: "form_group",
        children: <<~ERB
          <%= pb_rails("textarea", props: { name: "notes", onkeyup: "alert(1)" }) %>
          <%= pb_rails("select", props: { name: "genre", onchange: "alert(1)", attributes: { onfocus: "alert(1)" }, options: [{ value: "Pop" }] }) %>
        ERB
      ).render[:html]

      expect(html).to include(%(name="notes"), %(name="genre"), "Pop")
      expect(html).not_to include("alert(1)")
    end
  end

  describe "Draggable children" do
    it "renders only known tag names" do
      children = <<~ERB
        <%= pb_rails("draggable/draggable_container", props: { tag: "ul" }) do %>
          <%= pb_rails("draggable/draggable_item", props: { drag_id: "1", tag: "img src=x onerror=alert(1)" }) do %>
            Item
          <% end %>
        <% end %>
      ERB
      html = described_class.new(view_context: view_context, kit_name: "draggable", children: children).render[:html]

      expect(html).to include("<ul")
      expect(html).not_to include("onerror")
      expect(html).to include(%(id="item_1"))
    end
  end

  describe "Rails playground kits" do
    global_prop_names = JSON.parse(
      Playbook::Engine.root.join("app/pb_kits/playbook/utilities/global-props.schema.json").read
    )["props"].keys

    %w[
      body detail hashtag highlight icon_circle icon_value image
      label_pill label_value link pill source title_count title_detail
      background bread_crumbs button_toolbar container layout list nav
      pagination table timeline
      currency dashboard_value distribution_bar empty_state icon_stat_value legend loading_inline
      progress_pills progress_simple progress_step section_separator skeleton_loading stat_change stat_value
      date date_range_inline date_range_stacked date_stacked date_time
      date_time_stacked date_year_stacked time time_range_inline time_stacked
      timestamp weekday_stacked
      avatar contact home_address_street multiple_users multiple_users_stacked
      online_status person person_contact user user_badge
      date_picker time_picker multi_level_select filter passphrase
      circle_icon_button collapsible copy_button draggable fixed_confirmation_toast
      message overlay popover tooltip
      file_upload rich_text_editor
      pb_bar_graph pb_circle_chart pb_gauge_chart pb_line_graph
      form_group form_pill phone_number_input radio select selectable_card selectable_card_icon
      selectable_icon selectable_list star_rating textarea toggle
    ].each do |kit|
      it "renders every Rails preset for #{kit}" do
        schema = JSON.parse(Playbook.kit_path(kit, "", "kit.schema.json").read)
        config = JSON.parse(Playbook.kit_path(kit, "docs", "_playground.json").read)
        rails_props = schema["props"].select { |_, d| d["platforms"].blank? || d["platforms"].include?("rails") }
        rails_props = rails_props.merge(config.fetch("customProps", {}).select { |_, d| d["platforms"]&.include?("rails") })
        rails_modes = config.dig("structureModes", "modes").to_h.reject { |_, mode| mode["platforms"] && !mode["platforms"].include?("rails") }
        presets = config["presets"].select do |preset|
          (preset["platforms"].nil? || preset["platforms"].include?("rails")) &&
            (preset["structureMode"].nil? || rails_modes.key?(preset["structureMode"])) &&
            preset.fetch("props", {}).keys.all? { |name| rails_props.key?(name) || global_prop_names.include?(name) }
        end

        expect(presets).not_to be_empty

        presets.each do |preset|
          props, global_props = preset.fetch("props", {}).partition { |name, _| rails_props.key?(name) }.map(&:to_h)
          result = described_class.new(
            view_context: view_context,
            kit_name: kit,
            props: props,
            global_props: global_props,
            children: preset["children"].presence
          ).render

          expect(result[:error]).to be_nil, "#{kit} preset #{preset['name']} failed"
          expect(result[:html]).to be_present
        end
      end
    end
  end
end
