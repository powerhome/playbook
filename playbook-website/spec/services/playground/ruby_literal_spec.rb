# frozen_string_literal: true

require "rails_helper"

RSpec.describe Playground::RubyLiteral do
  describe ".parse_hash" do
    it "reads plain literal values" do
      parsed = described_class.parse_hash(<<~RUBY)
        { text: "He said \\"hi\\"", size: 4, ratio: 1.5, dark: true, link: nil, ids: ["a", 2], hover: { shadow: "deep" }, "data-id": "x" }
      RUBY

      expect(parsed).to eq(
        text: 'He said "hi"',
        size: 4,
        ratio: 1.5,
        dark: true,
        link: nil,
        ids: ["a", 2],
        hover: { shadow: "deep" },
        "data-id": "x"
      )
    end

    it "reads Date.parse with an ISO date" do
      expect(described_class.parse_hash('{ date: Date.parse("2026-04-09") }')).to eq(date: Date.new(2026, 4, 9))
      expect(described_class.parse_hash('{ date: ::Date.iso8601("2026-04-09") }')).to eq(date: Date.new(2026, 4, 9))
    end

    it "drops keys whose values are not plain literals, without running them" do
      parsed = described_class.parse_hash(<<~'RUBY')
        { text: "ok", run: system("touch /tmp/pwned"), var: @users, interp: "#{1 + 1}", date: Date.parse("tomorrow"), list: [1, exit] }
      RUBY

      expect(parsed).to eq(text: "ok")
    end

    it "returns an empty hash for anything but one hash literal" do
      expect(described_class.parse_hash('{ text: "a"')).to eq({})
      expect(described_class.parse_hash('puts "a"')).to eq({})
      expect(described_class.parse_hash("{ a: 1 }; { b: 2 }")).to eq({})
      expect(described_class.parse_hash(nil)).to eq({})
    end
  end
end
