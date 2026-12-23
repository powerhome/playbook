# frozen_string_literal: true

# rubocop:disable Layout/HashAlignment

module Playbook
  module PbBackground
    class Background < Playbook::KitBase
      prop :background_color, type: Playbook::Props::Enum,
                              values: %w[
                                gradient
                                dark
                                light
                                white
                                success
                                warning
                                error
                                info
                                neutral
                                primary
                                shadow
                                category_1
                                category_2
                                category_3
                                category_4
                                category_5
                                category_6
                                category_7
                                category_8
                                category_9
                                category_10
                                category_11
                                category_12
                                category_13
                                category_14
                                category_15
                                category_16
                                category_17
                                category_18
                                category_19
                                category_20
                                category_21
                                success_secondary
                                error_secondary
                                info_secondary
                                warning_secondary
                                neutral_secondary
                                primary_secondary
                                text_lt_default
                                text_lt_light
                                text_lt_lighter
                                text_dk_default
                                text_dk_light
                                text_dk_lighter
                                card_light
                                card_dark
                                data_1
                                data_2
                                data_3
                                data_4
                                data_5
                                data_6
                                data_7
                                data_8
                                border_light
                                border_dark
                                success_subtle
                                warning_subtle
                                error_subtle
                                info_subtle
                                neutral_subtle
                                product_1_background
                                product_1_highlight
                                product_2_background
                                product_2_highlight
                                product_3_background
                                product_3_highlight
                                product_4_background
                                product_4_highlight
                                product_5_background
                                product_5_highlight
                                product_6_background
                                product_6_highlight
                                product_7_background
                                product_7_highlight
                                product_8_background
                                product_8_highlight
                                product_9_background
                                product_9_highlight
                                product_10_background
                                product_10_highlight
                                product_11_background
                                product_11_highlight
                                product_12_background
                                product_12_highlight
                              ],
                              default: "light"
      prop :background_position, type: Playbook::Props::String,
                                default: nil
      prop :background_repeat, type: Playbook::Props::Enum,
                                values: %w[
                                  repeat
                                  repeat-x
                                  repeat-y
                                  no-repeat
                                  space
                                  round
                                  initial
                                  inherit
                                ],
                                default: "initial"

      prop :background_size, type: Playbook::Props::Enum,
                              values: %w[contain cover auto],
                              default: "cover"

      prop :image_url

      prop :tag, type: Playbook::Props::Enum,
                  values: %w[h1 h2 h3 h4 h5 h6 p div span tr th td thead col],
                  default: "div"

      prop :transition, type: Playbook::Props::Enum,
                        values: ["blur", "fade", "scale", nil],
                        default: nil

      prop :custom_color, type: Playbook::Props::String,
                          default: nil

      # Plain color values only: hex, rgb()/rgba(), hsl()/hsla() or a named color.
      SAFE_CSS_COLOR = %r{\A[#a-zA-Z0-9(),.%/ ]+\z}
      # Keywords, lengths, percentages and calc(); nothing that can end the declaration.
      SAFE_CSS_POSITION = %r{\A[a-zA-Z0-9(),.%+\-*/ ]+\z}
      CSS_URL_SCHEME = /\A([a-z][a-z0-9+.-]*):/i
      SAFE_CSS_URL_SCHEMES = %w[http https].freeze
      # Characters that would end the quoted url('...') value.
      CSS_URL_BREAKOUT = /['"()\\[:cntrl:]]/

      def classname
        generate_classname("pb_background_kit", image_classname, separator: " ")
      end

      def background_style
        declarations = []
        if safe_image_url
          declarations << "background-image: url('#{safe_image_url}')"
          declarations << "background-repeat: #{background_repeat}"
          declarations << "background-size: #{background_size}"
        end
        declarations << custom_background_color
        declarations << html_options_style
        declarations.compact_blank.join("; ").presence
      end

      def custom_background_color
        declarations = []
        declarations << "background-color: #{safe_custom_color}" if safe_custom_color
        declarations << "background-position: #{safe_background_position}" if safe_background_position
        declarations.join("; ")
      end

    private

      def image_classname
        background_class = safe_custom_color ? "pb_background_custom_color" : "pb_background_color_#{background_color}"
        background_class_lazy = safe_image_url && transition.present? ? " #{transition}" : ""
        "#{background_class}#{background_class_lazy}"
      end

      def safe_custom_color
        css_value_matching(custom_color, SAFE_CSS_COLOR)
      end

      def safe_background_position
        css_value_matching(background_position, SAFE_CSS_POSITION)
      end

      def css_value_matching(value, pattern)
        value = value.to_s.strip
        value if value.match?(pattern)
      end

      # Relative paths, http(s) and data:image/ URLs, with breakout characters percent-encoded.
      def safe_image_url
        url = image_url.to_s.strip
        return if url.empty?

        scheme = url[CSS_URL_SCHEME, 1]&.downcase
        return unless scheme.nil? || SAFE_CSS_URL_SCHEMES.include?(scheme) || url.match?(%r{\Adata:image/}i)

        url.gsub(CSS_URL_BREAKOUT) { |char| ERB::Util.url_encode(char) }
      end

      def html_options_style
        style = html_options[:style]
        style.is_a?(Hash) ? style.map { |key, value| "#{key.to_s.tr('_', '-')}: #{value}" }.join("; ") : style.to_s
      end
    end
  end
end
# rubocop:enable Layout/HashAlignment
