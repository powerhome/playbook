# frozen_string_literal: true

require_relative "../../../../app/pb_kits/playbook/pb_selectable_card/selectable_card"

RSpec.describe Playbook::PbSelectableCard::SelectableCard do
  subject { Playbook::PbSelectableCard::SelectableCard }

  it { is_expected.to define_boolean_prop(:checked).with_default(false) }
  it { is_expected.to define_boolean_prop(:dark).with_default(false) }
  it { is_expected.to define_boolean_prop(:disabled).with_default(false) }
  it { is_expected.to define_boolean_prop(:icon).with_default(false) }
  it { is_expected.to define_boolean_prop(:multi).with_default(true) }
  it { is_expected.to define_prop(:name) }
  it { is_expected.to define_prop(:text) }
  it { is_expected.to define_prop(:value) }
  it { is_expected.to define_hash_prop(:input_options).with_default({}) }
  it { is_expected.to define_prop(:variant).with_default("default") }

  describe "#classname" do
    it "returns namespaced class name", :aggregate_failures do
      expect(subject.new({}).classname).to eq "pb_selectable_card_kit_enabled"
      expect(subject.new(classname: "additional_class").classname).to eq "pb_selectable_card_kit_enabled additional_class"
      expect(subject.new(dark: true).classname).to eq "pb_selectable_card_kit_enabled dark"
      expect(subject.new(disabled: true).classname).to eq "pb_selectable_card_kit_disabled"
    end

    it "keeps dark directly after the state classes", :aggregate_failures do
      expect(subject.new(dark: true, margin_bottom: "sm").classname).to eq "pb_selectable_card_kit_enabled dark mb_sm"
      expect(subject.new(dark: true, error: true).classname).to eq "pb_selectable_card_kit_enabled error dark"
      expect(subject.new(checked: true, variant: "display_input").classname).to eq "pb_selectable_card_kit_checked_enabled display_input"
    end

    it "applies global props other than padding to the wrapper", :aggregate_failures do
      classname = subject.new(margin_bottom: "sm", padding: "lg", height: "xl").classname

      expect(classname).to include "mb_sm"
      expect(classname).to include "height_xl"
      expect(classname).not_to include "p_lg"
    end
  end

  describe "#label_class" do
    it "keeps padding on the label only", :aggregate_failures do
      label_class = subject.new(margin_top: "sm", padding: "lg").label_class

      expect(label_class).to eq "p_lg"
      expect(subject.new(padding: "lg", variant: "display_input").label_class).to eq "p_none"
    end

    it "also receives the cursor prop", :aggregate_failures do
      expect(subject.new(cursor: "default").label_class).to eq "cursor_default"
      expect(subject.new(cursor: "default").classname).to include "cursor_default"
    end

    it "drops its built-in bottom gap when the wrapper sets margin or height", :aggregate_failures do
      expect(subject.new({}).label_class).to eq ""
      expect(subject.new(margin_bottom: "none").label_class).to eq "mb_none"
      expect(subject.new(height: "xl").label_class).to eq "mb_none"
      expect(subject.new(margin_top: "sm").label_class).to eq ""
    end
  end
end
