# frozen_string_literal: true

require "spec_helper"

RSpec.describe PlaybookMcp::HtmlPostprocess do
  it "strips XML declarations from inlined SVGs" do
    html = %(<div><?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg"></svg></div>)
    expect(described_class.clean(html)).to eq(%(<div><svg xmlns="http://www.w3.org/2000/svg"></svg></div>))
  end

  it "makes every anchor open a new tab instead of navigating the iframe" do
    html = %(<p><a href="https://x.test" target="_self" rel="opener">x</a> <a class='b' href='/y'>y</a> <abbr>z</abbr></p>)
    out = described_class.clean(html)
    expect(out).to eq(
      %(<p><a href="https://x.test" target="_blank" rel="noopener noreferrer">x</a> ) +
      %(<a class='b' href='/y' target="_blank" rel="noopener noreferrer">y</a> <abbr>z</abbr></p>)
    )
  end

  it "is idempotent" do
    once = described_class.clean(%(<a href="/x">x</a>))
    expect(described_class.clean(once)).to eq(once)
  end
end
