# frozen_string_literal: true

require "rails_helper"

RSpec.describe Playground::PreviewLimits do
  let(:limit_error) { described_class::LimitExceeded }
  let(:max_collection) { described_class::MAX_COLLECTION_ELEMENTS }

  describe ".validate_element_count!" do
    it "allows collections at the per-collection limit" do
      expect { described_class.validate_element_count!({ "filters" => Array.new(max_collection) { |i| { "name" => i } } }) }
        .not_to raise_error
    end

    it "rejects an array or hash prop above the per-collection limit" do
      expect { described_class.validate_element_count!({ "sortOptions" => Array.new(max_collection + 1, "x") }) }
        .to raise_error(limit_error)
      expect { described_class.validate_element_count!({ "sortOptions" => (0..max_collection).to_h { |i| [i.to_s, i] } }) }
        .to raise_error(limit_error)
    end

    it "rejects an oversized collection nested inside another prop" do
      expect { described_class.validate_element_count!({ "user" => { "items" => Array.new(max_collection + 1, 1) } }) }
        .to raise_error(limit_error)
    end

    it "rejects many small collections that together exceed the total limit" do
      props = (0..(described_class::MAX_TOTAL_ELEMENTS / max_collection)).to_h { |i| ["prop#{i}", Array.new(max_collection, 1)] }

      expect { described_class.validate_element_count!(props) }.to raise_error(limit_error)
    end
  end

  describe ".with_element_budget" do
    let(:half_budget) { { "items" => Array.new(max_collection, 1) } }
    let(:calls_to_exceed) { (described_class::MAX_TOTAL_ELEMENTS / max_collection) + 1 }

    it "shares one total across calls, such as children props" do
      described_class.with_element_budget do
        (calls_to_exceed - 1).times { described_class.validate_element_count!(half_budget) }

        expect { described_class.validate_element_count!(half_budget) }.to raise_error(limit_error)
      end
    end

    it "starts each preview with a fresh budget" do
      2.times do
        described_class.with_element_budget do
          expect { (calls_to_exceed - 1).times { described_class.validate_element_count!(half_budget) } }.not_to raise_error
        end
      end
    end
  end
end
