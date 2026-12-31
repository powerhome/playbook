# frozen_string_literal: true

require_relative "../../../../app/pb_kits/playbook/pb_progress_pills/progress_pills"

RSpec.describe Playbook::PbProgressPills::ProgressPills do
  subject { Playbook::PbProgressPills::ProgressPills }

  it {
    is_expected.to define_boolean_prop(:dark)
      .with_default(false)
  }
  it {
    is_expected.to define_prop(:steps)
      .of_type(Playbook::Props::Number)
      .with_default(3)
  }
  it {
    is_expected.to define_prop(:active)
      .of_type(Playbook::Props::Number)
      .with_default(0)
  }
  it {
    is_expected.to define_prop(:title)
      .of_type(Playbook::Props::String)
      .with_default(nil)
  }
  it {
    is_expected.to define_prop(:value)
      .of_type(Playbook::Props::String)
      .with_default(nil)
  }

  it {
    is_expected.to define_boolean_prop(:full_width_pill)
      .with_default(false)
  }

  it {
    is_expected.to define_enum_prop(:color)
      .with_default("primary")
      .with_values("primary", "success", "warning", "error")
  }

  describe "#color_class" do
    it "returns nil for the default color" do
      expect(subject.new({ active: 2 }).color_class(1)).to be_nil
    end

    it "returns the color class for active steps only", :aggregate_failures do
      %w[success warning error].each do |color|
        kit = subject.new({ active: 2, color: color })

        expect(kit.color_class(1)).to eq " color_#{color}"
        expect(kit.color_class(2)).to eq " color_#{color}"
        expect(kit.color_class(3)).to be_nil
      end
    end
  end

  describe "#classname" do
    it "returns namespaced class name", :aggregate_failures do
      expect(subject.new({}).classname).to eq "pb_progress_pills_kit"
      expect(subject.new({ dark: true }).classname).to eq "pb_progress_pills_kit dark"
    end
  end
end
