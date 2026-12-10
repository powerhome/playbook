# frozen_string_literal: true

module PlaybookMcp
  module Middleware
    # Rejects an oversized /mcp body before anything parses it (auth, the call
    # logger, the MCP transport). PLAYBOOK_MCP_MAX_PROPS_BYTES only sees kit
    # props inside a parsed tool call, so it cannot protect the raw envelope.
    class BodyLimit
      PATH = "/mcp"

      def initialize(app)
        @app = app
      end

      def call(env)
        return @app.call(env) unless env["PATH_INFO"].to_s.start_with?(PATH)

        max = Rails.application.config.playbook_mcp.max_body_bytes
        return too_large(max) if oversized?(env, max)

        @app.call(env)
      end

    private

      def oversized?(env, max)
        length = env["CONTENT_LENGTH"].to_s
        return length.to_i > max if length.match?(/\A\d+\z/)

        # No length (chunked): read at most one byte past the cap, then rewind.
        input = env["rack.input"]
        return false unless input.respond_to?(:read) && input.respond_to?(:rewind)

        input.rewind
        over = input.read(max + 1).to_s.bytesize > max
        input.rewind
        over
      end

      def too_large(max)
        [413, { "Content-Type" => "application/json" }, [{ error: "payload_too_large", max_bytes: max }.to_json]]
      end
    end
  end
end
