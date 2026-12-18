# frozen_string_literal: true

require_relative "../../../../app/pb_kits/playbook/pb_background/background"

RSpec.describe Playbook::PbBackground::Background do
  subject { Playbook::PbBackground::Background }

  it { is_expected.to define_prop(:image_url) }
  it {
    is_expected.to define_enum_prop(:tag)
      .with_default("div")
      .with_values("h1", "h2", "h3", "h4", "h5", "h6", "p", "span", "div", "tr", "td", "th", "thead", "col")
  }
  it {
    is_expected.to define_enum_prop(:background_color)
      .with_default("light")
      .with_values("gradient", "dark", "light", "white", "success", "warning", "error", "info", "neutral", "primary", "shadow", "category_1", "category_2", "category_3", "category_4", "category_5", "category_6", "category_7", "category_8", "category_9", "category_10", "category_11", "category_12", "category_13", "category_14", "category_15", "category_16", "category_17", "category_18", "category_19", "category_20", "category_21", "text_lt_default", "text_lt_light", "text_lt_lighter", "text_dk_default", "text_dk_light", "text_dk_lighter", "card_light", "card_dark", "data_1", "data_2", "data_3", "data_4", "data_5", "data_6", "data_7", "data_8", "border_light", "border_dark", "success_secondary", "error_secondary", "info_secondary", "warning_secondary", "neutral_secondary", "primary_secondary", "success_subtle", "warning_subtle", "error_subtle", "info_subtle", "neutral_subtle", "product_1_background", "product_1_highlight", "product_2_background", "product_2_highlight", "product_3_background", "product_3_highlight", "product_4_background", "product_4_highlight", "product_5_background", "product_5_highlight", "product_6_background", "product_6_highlight", "product_7_background", "product_7_highlight", "product_8_background", "product_8_highlight", "product_9_background", "product_9_highlight", "product_10_background", "product_10_highlight", "product_11_background", "product_11_highlight", "product_12_background", "product_12_highlight")
  }
  it {
    is_expected.to define_enum_prop(:transition)
      .with_default(nil)
      .with_values("fade", "blur", "scale", nil)
  }
  it { is_expected.to define_prop(:custom_color) }

  it {
    is_expected.to define_enum_prop(:background_repeat)
      .with_default("initial")
      .with_values("repeat", "repeat-x", "repeat-y", "no-repeat", "space", "round", "initial", "inherit")
  }
  it {
    is_expected.to define_enum_prop(:background_size)
      .with_default("cover")
      .with_values("cover", "contain", "auto")
  }

  describe "#classname" do
    it "returns namespaced class name", :aggregate_failures do
      expect(subject.new({}).classname).to eq "pb_background_kit pb_background_color_light"
      expect(subject.new(background_color: "gradient").classname).to eq "pb_background_kit pb_background_color_gradient"
      expect(subject.new(padding: "xl").classname).to eq "pb_background_kit pb_background_color_light p_xl"
      expect(subject.new(background_color: "success").classname).to eq "pb_background_kit pb_background_color_success"
      expect(subject.new(background_color: "category_1").classname).to eq "pb_background_kit pb_background_color_category_1"
      expect(subject.new(transition: "fade", image_url: "test.jpeg").classname).to eq "pb_background_kit pb_background_color_light fade"
      expect(subject.new(custom_color: "#1d99a8").classname).to eq "pb_background_kit pb_background_custom_color"
    end
  end

  describe "#custom_background_color_and_position" do
    it "returns the background-color and background-position declarations" do
      kit = subject.new(custom_color: "#1d99a8", background_position: "center right")

      expect(kit.custom_background_color).to eq "background-color: #1d99a8; background-position: center right"
    end
  end

  describe "#background_style" do
    let(:image_url) { "https://images.unsplash.com/photo-1528459801416?ixlib=rb-1.2.1&w=1000&q=80" }
    let(:color_breakout) { "red; position: fixed; inset: 0; z-index: 9999" }

    def style_for(**props)
      subject.new(props).background_style
    end

    it "renders a valid image URL unchanged" do
      expect(style_for(image_url: image_url))
        .to eq "background-image: url('#{image_url}'); background-repeat: initial; background-size: cover"
    end

    it "keeps relative, spaced and data:image URLs", :aggregate_failures do
      expect(style_for(image_url: "/assets/my image.png")).to include "url('/assets/my image.png')"
      expect(style_for(image_url: "images/bg.png")).to include "url('images/bg.png')"
      expect(style_for(image_url: "data:image/png;base64,iVBORw0KGgo=")).to include "url('data:image/png;base64,iVBORw0KGgo=')"
    end

    it "percent-encodes characters that end the url() value", :aggregate_failures do
      style = style_for(image_url: "x'); position: fixed; inset: 0; z-index: 9999; background-image: url('https://elsewhere/img.png")

      expect(style).to eq "background-image: url('x%27%29; position: fixed; inset: 0; z-index: 9999; background-image: url%28%27https://elsewhere/img.png'); " \
                          "background-repeat: initial; background-size: cover"
      expect(style_for(image_url: "a\"b\\c\nd")).to include "url('a%22b%5Cc%0Ad')"
    end

    it "drops image URLs with other schemes", :aggregate_failures do
      expect(style_for(image_url: "javascript:alert(1)")).to be_nil
      expect(style_for(image_url: "data:text/html,hi")).to be_nil
      expect(subject.new(image_url: "javascript:alert(1)", transition: "fade").classname)
        .to eq "pb_background_kit pb_background_color_light"
    end

    it "keeps valid background positions", :aggregate_failures do
      expect(style_for(background_position: "center right")).to eq "background-position: center right"
      expect(style_for(background_position: "50% 10px")).to eq "background-position: 50% 10px"
      expect(style_for(background_position: "calc(100% - 10px) 0")).to eq "background-position: calc(100% - 10px) 0"
    end

    it "drops a background position breakout" do
      expect(style_for(background_position: "center; position: fixed; inset: 0")).to be_nil
    end

    it "keeps valid custom colors", :aggregate_failures do
      ["#0056CF", "#fff", "#ffffff80", "rgb(0, 86, 207)", "rgba(0,0,0,.5)", "hsl(214 100% 41%)", "tomato"].each do |color|
        expect(style_for(custom_color: color)).to eq "background-color: #{color}"
        expect(subject.new(custom_color: color).classname).to eq "pb_background_kit pb_background_custom_color"
      end
    end

    it "drops a custom color breakout and falls back to background_color", :aggregate_failures do
      [color_breakout, "red' x", 'red" x', "red} x", "red{ x", "red\\9", "red\nx"].each do |color|
        expect(style_for(custom_color: color)).to be_nil
        expect(subject.new(custom_color: color, background_color: "white").classname)
          .to eq "pb_background_kit pb_background_color_white"
      end
    end

    it "drops a custom color breakout when image_url is set" do
      expect(style_for(custom_color: color_breakout, image_url: image_url))
        .to eq "background-image: url('#{image_url}'); background-repeat: initial; background-size: cover"
    end

    it "applies custom color, position and html_options style with image_url" do
      style = style_for(image_url: image_url, custom_color: "#0056CF", background_position: "top",
                        html_options: { style: { min_height: "200px" } })

      expect(style).to eq "background-image: url('#{image_url}'); background-repeat: initial; background-size: cover; " \
                          "background-color: #0056CF; background-position: top; min-height: 200px"
    end

    it "applies a string html_options style without image_url" do
      expect(style_for(custom_color: "tomato", html_options: { style: "color: white" }))
        .to eq "background-color: tomato; color: white"
    end
  end

  describe "rendering", type: :kit do
    before { helper.extend Playbook::PbKitHelper }

    it "renders the image and html_options style on the element" do
      html = helper.pb_rails("background", props: { image_url: "/bg.png", html_options: { style: "min-height: 10px" } })

      expect(html).to have_tag("div.pb_background_kit[style=\"background-image: url('/bg.png'); background-repeat: initial; " \
                               "background-size: cover; min-height: 10px\"]")
    end

    it "renders no style attribute without image or custom values" do
      html = helper.pb_rails("background")

      expect(html).to have_tag("div.pb_background_kit.pb_background_color_light")
      expect(html).not_to include "style="
    end
  end
end
