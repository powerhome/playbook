# frozen_string_literal: true

require_relative "../../../../app/pb_kits/playbook/pb_title_count/title_count"

RSpec.describe Playbook::PbTitleCount::TitleCount do
  subject { Playbook::PbTitleCount::TitleCount }

  describe "#classname" do
    it "returns namespaced class name", :aggregate_failures do
      expect(subject.new({}).classname).to eq "pb_title_count_kit_left_sm"
      expect(subject.new(align: "center").classname).to eq "pb_title_count_kit_center_sm"
      expect(subject.new(size: "lg").classname).to eq "pb_title_count_kit_left_lg"
      expect(subject.new(align: "center", size: "lg").classname).to eq "pb_title_count_kit_center_lg"
      expect(subject.new(align: "right", size: "lg", dark: true).classname).to eq "pb_title_count_kit_right_lg dark"
    end
  end

  describe "#format_count" do
    it "adds thousands separators to the whole part", :aggregate_failures do
      expect(subject.new(count: 12).format_count).to eq "12"
      expect(subject.new(count: 123).format_count).to eq "123"
      expect(subject.new(count: 1234).format_count).to eq "1,234"
      expect(subject.new(count: 1_234_567).format_count).to eq "1,234,567"
      expect(subject.new(count: -1_234_567).format_count).to eq "-1,234,567"
      expect(subject.new(count: 1234.5678).format_count).to eq "1,234.5678"
    end

    it "returns an empty string when count is nil" do
      expect(subject.new({}).format_count).to eq ""
    end

    it "handles very large counts quickly" do
      digits = "9" * 64_000
      expect { Timeout.timeout(1) { subject.new(count: digits.to_i).format_count } }.not_to raise_error
    end
  end
end
