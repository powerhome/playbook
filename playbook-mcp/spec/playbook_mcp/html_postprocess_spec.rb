# frozen_string_literal: true

require "spec_helper"

RSpec.describe PlaybookMcp::HtmlPostprocess do
  it "strips XML declarations from inlined SVGs" do
    html = %(<div><?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg"></svg></div>)
    expect(described_class.clean(html)).to eq(%(<div><svg xmlns="http://www.w3.org/2000/svg"></svg></div>))
  end

  it "removes link destinations so no anchor can navigate or open a tab" do
    html = %(<p><a href="https://x.test" target="_self" rel="opener">x</a> <a class='b' href='/y'>y</a> ) +
           %(<a xlink:href=/z>z</a> <abbr title="t">w</abbr></p>)
    expect(described_class.clean(html)).to eq(
      %(<p><a>x</a> <a class='b'>y</a> <a>z</a> <abbr title="t">w</abbr></p>)
    )
  end

  it "is idempotent" do
    once = described_class.clean(%(<a href="/x" class="c">x</a>))
    expect(described_class.clean(once)).to eq(once)
  end
end
