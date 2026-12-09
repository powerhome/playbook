# frozen_string_literal: true

require "spec_helper"

RSpec.describe PlaybookMcp::Middleware::RateLimiter do
  let(:app) { ->(_env) { [200, {}, ["ok"]] } }

  before do
    allow(Rails.application.config.playbook_mcp).to receive(:rate_limit_max).and_return(2)
    allow(Rails.application.config.playbook_mcp).to receive(:rate_limit_window).and_return(60)
  end

  def mcp_env(consumer)
    { "PATH_INFO" => "/mcp", PlaybookMcp::Middleware::SharedSecret::CONSUMER_ENV => consumer, "rack.input" => StringIO.new }
  end

  it "returns 429 when over limit" do
    mw = described_class.new(app)
    env = mcp_env("librechat")
    expect(mw.call(env).first).to eq(200)
    expect(mw.call(env).first).to eq(200)
    expect(mw.call(env).first).to eq(429)
  end

  it "limits each consumer separately" do
    mw = described_class.new(app)
    2.times { mw.call(mcp_env("librechat")) }
    expect(mw.call(mcp_env("librechat")).first).to eq(429)
    expect(mw.call(mcp_env("dw_agent")).first).to eq(200)
  end
end

RSpec.describe PlaybookMcp::Middleware::SharedSecret do
  let(:app) { ->(env) { [200, {}, [env[described_class::CONSUMER_ENV].to_s]] } }
  let(:keys) { { "librechat" => "lc-s3cret", "dw_agent" => "dw-s3cret" } }

  before { allow(Rails.application.config.playbook_mcp).to receive(:consumer_keys).and_return(keys) }

  def call_mcp(key = nil)
    env = { "PATH_INFO" => "/mcp", "rack.input" => StringIO.new }
    env["HTTP_X_PLAYBOOK_MCP_KEY"] = key if key
    described_class.new(app).call(env)
  end

  it "is a no-op when no keys are configured" do
    allow(Rails.application.config.playbook_mcp).to receive(:consumer_keys).and_return({})
    expect(call_mcp.first).to eq(200)
  end

  it "rejects a missing key" do
    expect(call_mcp.first).to eq(401)
  end

  it "rejects an unknown key" do
    expect(call_mcp("nope").first).to eq(401)
  end

  it "accepts each consumer's key and records the consumer name" do
    status, _, body = call_mcp("lc-s3cret")
    expect([status, body.join]).to eq([200, "librechat"])

    status, _, body = call_mcp("dw-s3cret")
    expect([status, body.join]).to eq([200, "dw_agent"])
  end

  it "strips whitespace around the colon in PLAYBOOK_MCP_KEYS and the header" do
    parsed = described_class.parse_keys("librechat : lc-s3cret , dw_agent:  dw-s3cret , :blank , no_key: ")

    expect(parsed).to eq("librechat" => "lc-s3cret", "dw_agent" => "dw-s3cret")
    allow(Rails.application.config.playbook_mcp).to receive(:consumer_keys).and_return(parsed)
    expect(call_mcp(" lc-s3cret ").first).to eq(200)
  end

  it "allows /ui without key so browser iframes can load external_url" do
    status, = described_class.new(app).call("PATH_INFO" => "/ui/abc", "rack.input" => StringIO.new)
    expect(status).to eq(200)
  end
end

RSpec.describe PlaybookMcp::Middleware::McpCallLogger do
  let(:secret) { PlaybookMcp::Middleware::SharedSecret }
  let(:lines) { [] }

  before { allow(Rails.logger).to receive(:info) { |msg| lines << JSON.parse(msg) } }

  def call(status:, consumer: nil, body: "", key: nil, method: "POST")
    app = ->(env) do
      env["rack.input"].read # the transport consumes the body first
      env[secret::CONSUMER_ENV] = consumer if consumer
      [status, {}, ["ok"]]
    end
    env = { "PATH_INFO" => "/mcp", "REQUEST_METHOD" => method, "rack.input" => StringIO.new(body) }
    env[secret::HEADER] = key if key
    described_class.new(app).call(env)
    lines.last
  end

  it "logs consumer, tool, status and duration without arguments" do
    body = { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "render_kit", arguments: { kit: "card", secret: "s3" } } }.to_json
    line = call(status: 200, consumer: "librechat", body: body)
    expect(line).to include("event" => "mcp_call", "consumer" => "librechat", "rpc_method" => "tools/call",
                            "tool" => "render_kit", "status" => 200, "http_method" => "POST")
    expect(line["duration_ms"]).to be_a(Numeric)
    expect(line.to_json).not_to include("card")
    expect(line.to_json).not_to include("s3")
  end

  it "logs 401s with whether a key was sent, never the key or body" do
    line = call(status: 401, key: "leaked-key", body: { method: "tools/call", params: { name: "render_kit" } }.to_json)
    expect(line).to eq(line.slice("event", "consumer", "http_method", "status", "duration_ms", "key_present"))
    expect(line).to include("event" => "mcp_unauthorized", "consumer" => "unknown", "key_present" => true)
    expect(line.to_json).not_to include("leaked-key")
  end

  it "logs non-tool methods, batches and bad JSON without failing" do
    batch = [{ method: "initialize" }, { method: "tools/call", params: { name: "list_kits" } }].to_json
    expect(call(status: 200, consumer: "dw_agent", body: batch)).to include("rpc_method" => "initialize,tools/call", "tool" => "list_kits")
    expect(call(status: 200, consumer: "dw_agent", body: "{nope")).not_to have_key("tool")
    expect(call(status: 200, consumer: "dw_agent", method: "GET")).to include("http_method" => "GET", "status" => 200)
  end

  it "ignores names that are not plain identifiers" do
    body = { method: "tools/call", params: { name: "x\n{\"forged\":1}" } }.to_json
    expect(call(status: 200, consumer: "librechat", body: body)).not_to have_key("tool")
  end

  it "skips other paths" do
    app = ->(_env) { [200, {}, ["ok"]] }
    described_class.new(app).call({ "PATH_INFO" => "/health", "rack.input" => StringIO.new })
    expect(lines).to be_empty
  end
end

RSpec.describe PlaybookMcp::Middleware::BodyLimit do
  let(:app) { ->(env) { [200, {}, [env["rack.input"].read]] } }

  before { allow(Rails.application.config.playbook_mcp).to receive(:max_body_bytes).and_return(10) }

  def call(path: "/mcp", body: "", length: body.bytesize)
    env = { "PATH_INFO" => path, "REQUEST_METHOD" => "POST", "rack.input" => StringIO.new(body) }
    env["CONTENT_LENGTH"] = length.to_s if length
    described_class.new(app).call(env)
  end

  it "rejects an /mcp body over the cap by Content-Length, before the app reads it" do
    status, _, body = call(body: "x" * 11)
    expect(status).to eq(413)
    expect(JSON.parse(body.first)).to include("error" => "payload_too_large", "max_bytes" => 10)
  end

  it "rejects an oversized chunked body and leaves a small one readable" do
    expect(call(body: "x" * 11, length: nil).first).to eq(413)
    status, _, body = call(body: "x" * 10, length: nil)
    expect([status, body.first]).to eq([200, "x" * 10])
  end

  it "skips other paths" do
    expect(call(path: "/ui/abc", body: "x" * 11).first).to eq(200)
  end
end
