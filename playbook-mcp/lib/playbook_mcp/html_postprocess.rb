# frozen_string_literal: true

module PlaybookMcp
  module HtmlPostprocess
    ANCHOR_OPEN = /<a\b([^>]*)>/i
    LINK_ATTRS = /\s+(?:href|xlink:href|target|rel)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i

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
    # keep their text and lose the destination.
    def disable_links(html)
      html.gsub(ANCHOR_OPEN) { "<a#{Regexp.last_match(1).gsub(LINK_ATTRS, '')}>" }
    end
  end
end
