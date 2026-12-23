# frozen_string_literal: true

require "spec_helper"

RSpec.describe PlaybookMcp::HtmlPostprocess do
  it "strips XML declarations from inlined SVGs" do
    html = %(<div><?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg"></svg></div>)
    expect(described_class.clean(html)).to eq(%(<div><svg xmlns="http://www.w3.org/2000/svg"></svg></div>))
  end

  it "removes link destinations so no anchor can navigate or open a tab" do
    html = %(<p><a href="https://x.test" target="_self" rel="opener" ping="/p">x</a> <a class='b' href='/y'>y</a> ) +
           %(<abbr title="t">w</abbr></p><map><area href="/m"></map>)
    expect(described_class.clean(html)).to eq(
      %(<p><a>x</a> <a class="b">y</a> <abbr title="t">w</abbr></p><map><area></map>)
    )
  end

  it "parses tags as a browser does, so a quoted '>' or missing space cannot hide an href" do
    html = %(<a title="x>y" href="https://evil.test">a</a><a class="c"href=/y>b</a>) +
           %(<svg><a xlink:href="/z"><text>c</text></a></svg>)
    out = described_class.clean(html)
    expect(out).not_to match(/href/i)
    expect(out).to include(%(<a title="x>y">a</a>), %(<a class="c">b</a>), "<text>c</text>")
  end

  it "leaves markup without link attributes byte-for-byte unchanged" do
    html = %(<div class='k'><a name="top">t</a><abbr>x</abbr><svg viewBox="0 0 1 1"></svg></div>)
    expect(described_class.clean(html)).to equal(html).or eq(html)
  end

  it "strips links from a full document" do
    html = %(<!DOCTYPE html><html><head></head><body><a href="/x">x</a></body></html>)
    expect(described_class.clean(html)).to include("<a>x</a>").and include("<!DOCTYPE html>")
  end

  it "is idempotent" do
    once = described_class.clean(%(<a href="/x" class="c">x</a>))
    expect(described_class.clean(once)).to eq(once)
  end
end
