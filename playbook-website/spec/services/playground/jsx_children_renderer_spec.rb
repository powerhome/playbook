# frozen_string_literal: true

require "rails_helper"

RSpec.describe Playground::JsxChildrenRenderer do
  let(:view_context) { Object.new }
  let(:renderer) { described_class.new(view_context: view_context) }

  describe "#parse_jsx_attrs" do
    it "does not treat words inside attribute values as boolean shorthands" do
      props = renderer.send(:parse_jsx_attrs, ' text="A dark caption" ')

      expect(props[:text]).to eq("A dark caption")
      expect(props).not_to have_key(:dark)
    end

    it "still detects bare boolean shorthand props" do
      props = renderer.send(:parse_jsx_attrs, ' text="Hello" dark grow ')

      expect(props[:text]).to eq("Hello")
      expect(props[:dark]).to be(true)
      expect(props[:grow]).to be(true)
    end

    it "reads any bare boolean prop and new Date values" do
      props = renderer.send(:parse_jsx_attrs, ' active date={new Date("2026-04-09T15:30:00.000Z")} text="Nav" ')

      expect(props).to eq(active: true, date: Date.new(2026, 4, 9), text: "Nav")
    end
  end

  describe "#render" do
    let(:rendered) { [] }
    let(:view_context) do
      calls = rendered
      ctx = Object.new
      ctx.define_singleton_method(:pb_rails) do |kit, props: {}, &block|
        calls << { kit: kit, props: props, inner: block&.call.to_s }
        "ok:#{kit}".html_safe
      end
      ctx
    end

    it "maps dotted subcomponents and nested tags with the same name" do
      renderer.render(<<~JSX)
        <Table.Body>
          <Table.Row>
            <Table.Cell colSpan={2} text="Ada" />
          </Table.Row>
        </Table.Body>
        <Card padding="sm">
          <Card>Inner</Card>
          After
        </Card>
      JSX

      expect(rendered.map { |call| call[:kit] }).to eq(%w[table/table_cell table/table_row table/table_body card card])
      expect(rendered.first[:props]).to include(colspan: 2, text: "Ada")
      expect(rendered.last).to include(props: { padding: "sm" }, inner: "ok:card\nAfter")
    end

    it "renames React-only BreadCrumbItem props for Rails" do
      renderer.render('<BreadCrumbItem component="span" href="/users">Users</BreadCrumbItem>')

      expect(rendered.first).to include(kit: "bread_crumbs/bread_crumb_item", props: { link: "/users" }, inner: "Users")
    end
  end
end
