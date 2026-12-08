# frozen_string_literal: true

require "rails_helper"
require "will_paginate"
require "playbook/pagination_renderer"

RSpec.describe Playbook::Pagination::Rails, type: :helper do
  before do
    allow(helper).to receive(:url_for).and_wrap_original do |method, options|
      next method.call(options) unless options.is_a?(Hash)

      "/calls?page=#{options[:page]}"
    end
  end

  let(:collection) { WillPaginate::Collection.new(current_page, 20, total_pages * 20) }

  subject { helper.will_paginate(collection, renderer: described_class) }

  describe "mobile dropdown" do
    context "with a short collection" do
      let(:current_page) { 2 }
      let(:total_pages) { 5 }

      it "lists every page" do
        expect(subject).to have_tag(".pagination-dropdown-option", count: 5)
        (1..5).each do |page|
          expect(subject).to have_tag(".pagination-dropdown-option a[href='/calls?page=#{page}']", text: "Page #{page}")
        end
      end
    end

    context "with a collection at the page cap" do
      let(:current_page) { 50 }
      let(:total_pages) { described_class::MOBILE_DROPDOWN_MAX_PAGES }

      it "lists every page" do
        expect(subject).to have_tag(".pagination-dropdown-option", count: described_class::MOBILE_DROPDOWN_MAX_PAGES)
        expect(subject).to have_tag(".pagination-dropdown-option a[href='/calls?page=1']", text: "Page 1")
        expect(subject).to have_tag(".pagination-dropdown-option a[href='/calls?page=#{total_pages}']", text: "Page #{total_pages}")
      end
    end

    context "with a collection one page over the cap" do
      let(:current_page) { 50 }
      let(:total_pages) { described_class::MOBILE_DROPDOWN_MAX_PAGES + 1 }

      it "lists only the desktop pages" do
        expect(subject).to have_tag(".pagination-dropdown-option", count: 13)
        expect(subject).not_to have_tag(".pagination-dropdown-option a[href='/calls?page=3']")
      end
    end

    context "with a long collection" do
      let(:current_page) { 20_932 }
      let(:total_pages) { 41_864 }

      it "lists the pages near the current one and the ends" do
        expect(subject).to have_tag(".pagination-dropdown-option", count: 13)
        [1, 2, *20_928..20_936, 41_863, 41_864].each do |page|
          expect(subject).to have_tag(".pagination-dropdown-option a[href='/calls?page=#{page}']", text: "Page #{page}")
        end
      end

      it "leaves out the pages in between" do
        expect(subject).not_to have_tag(".pagination-dropdown-option a[href='/calls?page=3']")
        expect(subject).not_to have_tag(".pagination-dropdown-option a[href='/calls?page=41862']")
      end

      it "marks the current page active" do
        expect(subject).to have_tag(".pagination-dropdown-option.active", count: 1)
        expect(subject).to have_tag(".pagination-dropdown-option.active a[href='/calls?page=20932']", text: "Page 20932")
      end

      it { is_expected.to have_tag(".pagination-dropdown-total", text: "of 41864") }
    end

    context "on the first page of a long collection" do
      let(:current_page) { 1 }
      let(:total_pages) { 41_864 }

      it "offers as many pages as the desktop links" do
        expect(subject).to have_tag(".pagination-desktop .pagination-number", count: 11)
        expect(subject).to have_tag(".pagination-dropdown-option", count: 11)
      end
    end
  end
end
