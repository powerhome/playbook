# frozen_string_literal: true

module Playbook
  module PbTitleCount
    class TitleCount < Playbook::KitBase
      prop :align, type: Playbook::Props::Enum,
                   values: %w[left center right],
                   default: "left"
      prop :size, type: Playbook::Props::Enum,
                  values: %w[lg sm],
                  default: "sm"
      prop :title
      prop :count, type: Playbook::Props::Numeric

      def classname
        generate_classname("pb_title_count_kit", align, size)
      end

      def title_size
        size == "lg" ? 3 : 4
      end

      def format_count
        return "" if count.nil?

        whole, fraction = count.to_s.split(".", 2)
        # Group from the right on the reversed string so each step is a fixed-size match (linear time).
        delimited = whole.reverse.gsub(/(\d{3})(?=\d)/, '\1,').reverse
        [delimited, fraction].compact.join(".")
      end
    end
  end
end
