# frozen_string_literal: true

module PlaybookMcp
  module HtmlPostprocess
    ANCHOR_OPEN = /<a\b([^>]*)>/i
    TARGET_OR_REL = /\s+(?:target|rel)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i

  module_function

    # Playbook Icon kit historically serialized Nokogiri::XML documents, which
    # injects <?xml version="1.0"?> before each <svg>. Strip any leftovers so
    # HTML/srcdoc hosts see well-formed markup.
    def clean(html)
      isolate_links(html.to_s.gsub(/<\?xml\b[^?]*\?>\s*/i, ""))
    end

    # A link that navigates the render iframe hands it to a page that can post
    # its own MCP-UI messages to the host. Every anchor opens a new tab instead.
    def isolate_links(html)
      html.gsub(ANCHOR_OPEN) do
        attrs = Regexp.last_match(1).gsub(TARGET_OR_REL, "")
        self_closing = attrs.end_with?("/")
        attrs = attrs.chomp("/").rstrip
        %(<a#{attrs} target="_blank" rel="noopener noreferrer"#{' /' if self_closing}>)
      end
    end
  end
end
