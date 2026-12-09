# frozen_string_literal: true

require "nokogiri"

module PlaybookMcp
  module HtmlPostprocess
    # Cheap pre-check: only markup that could hold an <a> / <area> gets parsed.
    ANCHOR_HINT = /<a/i
    LINK_ELEMENTS = "descendant-or-self::*[local-name()='a' or local-name()='area']"
    # Destination and navigation attributes, in any namespace (xlink:href on SVG <a>).
    LINK_ATTRIBUTES = %w[href target rel ping download].freeze

  module_function

    # Playbook Icon kit historically serialized Nokogiri::XML documents, which
    # injects <?xml version="1.0"?> before each <svg>. Strip any leftovers so
    # HTML/srcdoc hosts see well-formed markup.
    def clean(html)
      disable_links(html.to_s.gsub(/<\?xml\b[^?]*\?>\s*/i, ""))
    end

    # A link that navigates the render iframe hands it to a page the host still
    # trusts to post MCP-UI messages. New tabs are no way out either: hosts sandbox
    # the iframe without allow-popups, so target="_blank" links are dead. Anchors
    # keep their text and lose the destination. Parsed as a browser would (HTML5),
    # so quoted ">" or missing spaces between attributes cannot hide an href.
    def disable_links(html)
      return html unless html.match?(ANCHOR_HINT)

      doc = parse(html)
      changed = false
      doc.xpath(LINK_ELEMENTS).each do |node|
        node.attribute_nodes.each do |attr|
          next unless LINK_ATTRIBUTES.include?(attr.name.downcase)

          attr.remove
          changed = true
        end
      end
      changed ? doc.to_html : html
    end

    # Chart text goes to Highcharts' own HTML parser: drop <a> elements, keep their text.
    def unwrap_links(text)
      return text unless text.match?(ANCHOR_HINT)

      fragment = Nokogiri::HTML5.fragment(text)
      anchors = fragment.xpath(LINK_ELEMENTS)
      return text if anchors.empty?

      anchors.each { |node| node.replace(node.children) }
      fragment.to_html
    end

    def parse(html)
      html.match?(/\A\s*(?:<!doctype|<html)/i) ? Nokogiri::HTML5(html) : Nokogiri::HTML5.fragment(html)
    end
  end
end
