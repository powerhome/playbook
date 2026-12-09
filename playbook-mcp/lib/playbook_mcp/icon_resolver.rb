# frozen_string_literal: true

module PlaybookMcp
  # Agents often pass Font Awesome / colloquial icon names that are not in
  # @powerhome/playbook-icons. Playbook then falls back to empty <i class="fa-…">
  # (no webfont in MCP docs) — looks like a colored circle with no glyph.
  # Rewrite top-level icon props to real catalog ids before pb_rails, and report
  # every substitution so the model knows what rendered. MCP-only; no Playbook changes.
  module IconResolver
    # Common LLM / FA names → playbook-icons ids (when alias map does not cover them).
    REMAPS = {
      "percentage" => "percent",
      "mail" => "envelope",
      "email" => "envelope",
      "settings" => "cog",
      "trending-up" => "chart-line-up",
      "trending-down" => "chart-line-down",
      "trend-up" => "chart-line-up",
      "trend-down" => "chart-line-down",
      "revenue" => "chart-line",
      "conversion" => "percent",
      "aov" => "cart-shopping",
      "kpi" => "chart-bar",
      "fa-chart-line" => "chart-line",
      "fa-users" => "users",
      "fa-user" => "user",
      "fa-dollar" => "currency-dollar",
      "fa-dollar-sign" => "currency-dollar",
    }.freeze

    DEFAULT_ICON = "circle-info"

    class << self
      # Only the kit's own top-level `icon` prop: an `icon` key inside table data
      # or chart options is the caller's data, not a glyph. Appends one note per
      # rewritten name to `notices`.
      def apply(props, notices = nil)
        icon = props["icon"]
        return props unless icon.is_a?(String) && IconCatalog.available?

        resolved = resolve(icon)
        return props if resolved == icon

        notices&.push(notice(icon, resolved))
        props.merge("icon" => resolved)
      end

      def notice(name, resolved)
        if resolved == DEFAULT_ICON && normalize(name) != DEFAULT_ICON
          "Icon '#{name}' is not a playbook-icons id; rendered '#{DEFAULT_ICON}' instead. Call list_icons for valid names."
        else
          "Icon '#{name}' rendered as '#{resolved}'."
        end
      end

      def resolve(name)
        return name if name.nil? || !name.is_a?(String) || name.strip.empty?
        return name unless IconCatalog.available?

        normalized = normalize(name)
        return normalized if known?(normalized)

        remapped = REMAPS[normalized]
        return remapped if remapped && known?(remapped)

        aliased = resolve_alias(normalized)
        return aliased if aliased && known?(aliased)

        # No guessing by substring: a near match is a different glyph.
        DEFAULT_ICON
      end

    private

      def normalize(name)
        name.to_s.strip.downcase
            .gsub(/\Afa[srbk]?\s+/, "")
            .sub(/\Afa-/, "")
            .tr("_", "-")
            .gsub(/\s+/, "-")
      end

      def known?(name)
        IconCatalog.names.include?(name)
      end

      def resolve_alias(name)
        aliases = IconCatalog.aliases[name]
        return nil unless aliases

        if aliases.is_a?(Array)
          aliases.find { |candidate| known?(candidate) }
        else
          aliases.to_s
        end
      end
    end
  end
end
