# frozen_string_literal: true

require "erb"
require "uri"

module PlaybookMcp
  class Document
    def initialize(body_html:, asset_base_url: nil, charts: false, include_rails: nil, title: "Playbook")
      @body_html = body_html
      @asset_base_url = (asset_base_url.presence || Rails.application.config.playbook_mcp.asset_base_url).to_s.chomp("/")
      @charts = charts
      # Chart-only documents skip rails.js (chart IIFE hydrates mounts). Mixed
      # layouts need rails.js for table/collapsible JS plus the chart IIFE.
      @include_rails = include_rails.nil? ? !charts : include_rails
      @title = title
    end

    def to_html
      # Keep free of 100vh / fixed viewport heights — LibreChat auto-resizes
      # the MCP-UI iframe to content height; fixed heights clip.
      body = HtmlPostprocess.clean(@body_html)
      <<~HTML
        <!DOCTYPE html>
        <html lang="en">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          #{csp_meta}
          <title>#{ERB::Util.html_escape(@title)}</title>
          <link rel="stylesheet" href="#{asset_url('playbook.css')}" />
        </head>
        <body style="margin:0;padding:16px;background:#fff;"#{parent_origins_attr}>
          #{body}
          #{scripts}
        </body>
        </html>
      HTML
    end

    def self.charts_kit?(kit)
      SchemaStore.instance.chart_kit?(kit)
    end

  private

    # Iframe scripts post only to these parent origins (none set: any parent).
    def parent_origins_attr
      origins = HostPolicy.parent_origins
      return "" if origins.empty?

      %( data-pb-mcp-parent-origins="#{ERB::Util.html_escape(origins.join(' '))}")
    end

    def asset_url(path)
      # Version-stamp so sandboxed iframes bust cache across Playbook releases.
      stamped = "#{path}?v=#{ERB::Util.url_encode(Playbook::VERSION)}"
      base = @asset_base_url
      base.empty? ? "/assets/#{stamped}" : "#{base}/assets/#{stamped}"
    end

    # LibreChat mounts ui:// HTML in a srcdoc iframe (opaque origin). CSP 'self'
    # matches nothing there, so absolute asset URLs must name their origin
    # explicitly. If we have no absolute asset base, omit CSP — sandbox isolates.
    def csp_meta
      origin = asset_origin
      return "" if origin.blank?

      content = [
        "default-src 'none'",
        "base-uri 'none'",
        "img-src #{origin} data:",
        "font-src #{origin} data:",
        "style-src #{origin} 'unsafe-inline'",
        # Classic external scripts only (no importmap / inline JS).
        "script-src #{origin}",
        "connect-src #{origin}",
        # Form submits would navigate the iframe away from this render.
        "form-action 'none'",
      ].join("; ")

      %(<meta http-equiv="Content-Security-Policy" content="#{content}" />)
    end

    def asset_origin
      return "" if @asset_base_url.blank?

      uri = URI.parse(@asset_base_url)
      return "" if uri.scheme.blank? || uri.host.blank?

      origin = "#{uri.scheme}://#{uri.host}"
      origin += ":#{uri.port}" if uri.port && ![80, 443].include?(uri.port)
      origin
    rescue URI::InvalidURIError
      ""
    end

    def scripts
      parts = []
      parts << rails_scripts if @include_rails
      parts << chart_scripts if @charts
      # Every kit (tables/cards/layouts/charts): tell @mcp-ui/client the iframe height.
      parts << %(<script src="#{asset_url('playbook-mcp-resize.js')}"></script>)
      parts.join("\n")
    end

    def rails_scripts
      unless RailsPeers.available?
        missing = RailsPeers.missing.join(", ")
        return <<~HTML
          <!-- Rails kit bundle missing (#{ERB::Util.html_escape(missing)}). Run bin/vendor_chart_peers. -->
          <p style="font:14px sans-serif;color:#666;">
            Table/collapsible JS unavailable: run bin/vendor_chart_peers to build the self-contained playbook-rails bundle.
          </p>
        HTML
      end

      %(<script src="#{asset_url(RailsPeers.asset_relative_path)}"></script>)
    end

    def chart_scripts
      unless ChartPeers.available?
        missing = ChartPeers.missing.join(", ")
        return <<~HTML
          <!-- Chart bundle missing (#{ERB::Util.html_escape(missing)}). Run bin/vendor_chart_peers. -->
          <p style="font:14px sans-serif;color:#666;">
            Chart interactivity unavailable: run bin/vendor_chart_peers to build the self-contained chart bundle.
          </p>
        HTML
      end

      # One classic IIFE — no importmap, no type=module, no bare specifiers.
      %(<script src="#{asset_url(ChartPeers.asset_relative_path)}"></script>)
    end
  end
end
