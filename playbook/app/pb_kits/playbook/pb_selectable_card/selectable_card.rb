# frozen_string_literal: true

module Playbook
  module PbSelectableCard
    class SelectableCard < Playbook::KitBase
      # Padding stays on the label so it remains inside the card border;
      # every other global prop is applied to the parent wrapper.
      PADDING_PROP_MAP = SPACING_PROP_MAP.select { |name, _| name.start_with?("padding") }.freeze
      WRAPPER_SPACING_PROP_MAP = SPACING_PROP_MAP.except(*PADDING_PROP_MAP.keys).freeze

      prop :checked, type: Playbook::Props::Boolean,
                     default: false
      prop :disabled, type: Playbook::Props::Boolean,
                      default: false
      prop :error, type: Playbook::Props::Boolean,
                   default: false
      prop :icon, type: Playbook::Props::Boolean,
                  default: false
      prop :multi, type: Playbook::Props::Boolean,
                   default: true
      prop :input_id, type: Playbook::Props::String

      prop :input_options, type: Playbook::Props::HashProp,
                           default: {}
      prop :name
      prop :text
      prop :value
      prop :variant, type: Playbook::Props::String,
                     default: "default"

      # Consumer CSS matches on "pb_selectable_card_kit_checked_enabled dark" (prefix),
      # so dark must follow the state classes and precede the utility classes.
      def classname
        generate_classname(
          ["pb_selectable_card_kit", checked_class, enable_disabled_class].compact.join("_"),
          display_input_class,
          error_class,
          dark_props,
          separator: " ",
          include_dark: false
        )
      end

      def spacing_props(prop_map = WRAPPER_SPACING_PROP_MAP)
        super
      end

      def input_id_present
        input_id.present? ? input_id : name
      end

      def additional_input_options
        input_options.merge(
          id: input_id_present,
          disabled: disabled
        )
      end

      def input
        multi ? "checkbox" : "radio"
      end

      # The label is the clickable surface and sets its own cursor, so it needs the cursor prop too.
      def label_class
        [
          variant == "display_input" ? "p_none" : spacing_props(PADDING_PROP_MAP),
          cursor_props,
          wrapper_owns_space? ? "mb_none" : nil,
        ].compact.join(" ")
      end

      def is_checked
        checked ? "checked" : ""
      end

      def is_disabled
        disabled ? "disabled" : ""
      end

      def status
        error ? "negative" : nil
      end

    private

      # These replace the label's built-in bottom gap when set on the wrapper.
      def wrapper_owns_space?
        [height, margin, margin_bottom, margin_y, max_height, min_height].any?
      end

      def checked_class
        checked ? "checked" : nil
      end

      def enable_disabled_class
        disabled ? "disabled" : "enabled"
      end

      def error_class
        error ? "error" : nil
      end

      def display_input_class
        "display_input" if variant == "display_input"
      end
    end
  end
end
