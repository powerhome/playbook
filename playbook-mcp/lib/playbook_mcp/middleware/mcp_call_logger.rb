# frozen_string_literal: true

module PlaybookMcp
  module Middleware
    # One structured log line per /mcp request: consumer, JSON-RPC method, tool
    # name, HTTP status and duration. Never the arguments or the key value, so a
    # leaked key shows up as unexpected traffic and an unused key can be revoked.
    # Runs before SharedSecret so 401s and 429s are logged too.
    class McpCallLogger
      PATH = "/mcp"
      NAME = %r{\A[\w./-]{1,64}\z}

      def initialize(app)
        @app = app
      end

      def call(env)
        return @app.call(env) unless env["PATH_INFO"].to_s.start_with?(PATH)

        started = Process.clock_gettime(Process::CLOCK_MONOTONIC)
        status, headers, body = @app.call(env)
        log(env, status, started)
        [status, headers, body]
      end

    private

      def log(env, status, started)
        consumer = env[SharedSecret::CONSUMER_ENV]
        entry = {
          event: status == 401 ? "mcp_unauthorized" : "mcp_call",
          consumer: consumer || "unknown",
          http_method: env["REQUEST_METHOD"],
          status: status,
          duration_ms: ((Process.clock_gettime(Process::CLOCK_MONOTONIC) - started) * 1000).round(1),
        }
        # Only authenticated bodies are parsed; a 401 records whether a key was sent, never its value.
        if status == 401
          entry[:key_present] = env[SharedSecret::HEADER].to_s.strip.present?
        elsif consumer
          entry.merge!(rpc_names(env))
        end
        Rails.logger.info(entry.to_json)
      rescue => e
        Rails.logger.warn({ event: "mcp_call_log_failed", error: e.class.name }.to_json)
      end

      # JSON-RPC method and tools/call name (batches: every name, in order).
      def rpc_names(env)
        input = env["rack.input"]
        return {} unless env["REQUEST_METHOD"] == "POST" && input.respond_to?(:rewind)

        input.rewind
        raw = input.read
        input.rewind
        messages = Array.wrap(JSON.parse(raw)).grep(Hash)
        {
          rpc_method: messages.filter_map { |m| safe_name(m["method"]) }.join(","),
          tool: messages.filter_map { |m| safe_name(m.dig("params", "name")) if m["method"] == "tools/call" }.join(","),
        }.reject { |_, v| v.empty? }
      rescue JSON::ParserError
        {}
      end

      def safe_name(value)
        value.to_s if value.is_a?(String) && value.match?(NAME)
      end
    end
  end
end
