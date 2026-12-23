# frozen_string_literal: true

# spec/controllers/pages_controller_spec.rb
require "rails_helper"

RSpec.describe PagesController, type: :controller do
  describe "GET #application" do
    it "responds successfully" do
      get :application
      expect(response).to be_successful
    end

    it "assigns variables" do
      get :application
      expect(assigns(:kits)).to be_present
      expect(assigns(:dark)).to be_in([true, false])
      expect(assigns(:type)).to eq("rails")
      expect(assigns(:examples)).to be_an(Array)
    end

    it "renders the correct template" do
      get :application
      expect(response).to render_template("application")
    end

    it "keeps pagination demo data deterministic across requests" do
      get :application, params: { page: 2 }

      expect(assigns(:users)).to eq(["Demo User 3", "Demo User 4"])
      expect(assigns(:users).total_entries).to eq(9)
      expect(assigns(:extra_users)).to eq(["Demo User 3", "Demo User 4"])
      expect(assigns(:extra_users).total_entries).to eq(2000)
    end

    it "does not echo unknown query params into prerendered pagination links" do
      @request.env["PATH_INFO"] = "/kits/pagination/rails"
      get :application, params: { name: "pagination", platform: "rails", page: 3, sort: "year_asc", junk: "x" * 1000 }, format: :json

      json = JSON.parse(response.body)
      html = json["examples"].first["rendered"]
      expect(html).not_to include("junk")
      expect(html).to include("page=4", "sort=year_asc")
      expect(json["params"]["junk"]).to be_present
    end

    it "returns guide content for getting started dependencies guide" do
      @request.env["PATH_INFO"] = "/guides/getting_started/dependencies"
      get :application, params: { page: "dependencies" }, format: :json

      json = JSON.parse(response.body)
      expect(json["guide_page_content"]).to be_present
      expect(json["guide_page_content"]).to include("Dependencies")
      expect(json["icons_by_category"]).to be_nil
    end

    ["../../../../../CHANGELOG", "dep*", "dependencies*", "../getting_started/dependencies"].each do |page|
      it "does not read guide content for unsafe page #{page.inspect}" do
        @request.env["PATH_INFO"] = "/guides/design_guidelines/#{page}"
        get :application, params: { page: page }, format: :json

        expect(JSON.parse(response.body)["guide_page_content"]).to be_nil
      end
    end

    it "returns icon catalog data for /icons.json" do
      @request.env["PATH_INFO"] = "/icons"
      get :application, format: :json

      json = JSON.parse(response.body)
      expect(json["icons_by_category"]).to be_present
      expect(json["guide_page_content"]).to be_nil
    end

    it "returns icon catalog data for /icons/ with trailing slash" do
      @request.env["PATH_INFO"] = "/icons/"
      get :application, format: :json

      json = JSON.parse(response.body)
      expect(json["icons_by_category"]).to be_present
    end
  end

  describe "GET /playground.json gate" do
    around do |example|
      previous = Rails.application.config.x.rails_playground_enabled
      example.run
    ensure
      Rails.application.config.x.rails_playground_enabled = previous
    end

    def request_playground_json
      @request.env["PATH_INFO"] = "/playground"
      get :application, format: :json
    end

    context "when PLAYBOOK_RAILS_PLAYGROUND_ENABLED is off" do
      before { Rails.application.config.x.rails_playground_enabled = false }

      it "returns 404 for playground JSON even if Host / X-Forwarded-Host are spoofed" do
        @request.host = "PLAYBOOK.POWERAPP.CLOUD"
        @request.headers["X-Forwarded-Host"] = "anything.example"
        request_playground_json
        expect(response).to have_http_status(:not_found)
        expect(response.body).to be_blank
      end

      it "still serves the HTML /playground shell" do
        @request.env["PATH_INFO"] = "/playground"
        get :application
        expect(response).to be_successful
        expect(response).to render_template("application")
      end

      it "omits playground_config from kit JSON" do
        @request.env["PATH_INFO"] = "/kits/button/react"
        get :application, params: { name: "button", platform: "react" }, format: :json

        json = JSON.parse(response.body)
        expect(json["playground_config"]).to be_nil
      end
    end

    context "when PLAYBOOK_RAILS_PLAYGROUND_ENABLED is on" do
      before { Rails.application.config.x.rails_playground_enabled = true }

      it "returns playground builder payloads" do
        request_playground_json
        expect(response).to be_successful

        json = JSON.parse(response.body)
        expect(json["playground_kits"]).to be_an(Array)
        expect(json["playground_kits"]).not_to be_empty
      end

      it "serves the generated playground config without merging the overrides over it" do
        @request.env["PATH_INFO"] = "/kits/card/react"
        get :application, params: { name: "card", platform: "react" }, format: :json

        groups = JSON.parse(response.body).dig("playground_config", "groups").map { |group| group["name"] }
        expect(groups).to include("Card.Header props", "Card.Body props")
      end
    end
  end

  describe "#rewrite_prerendered_example_urls" do
    it "strips .json from example links and keeps query strings and anchors" do
      html = '<a href="/kits/x/rails.json?page=2">2</a><a href="/kits/filter/rails.json#filter_interactive">Clear</a>'

      expect(controller.send(:rewrite_prerendered_example_urls, html)).to eq(
        '<a href="/kits/x/rails?page=2">2</a><a href="/kits/filter/rails#filter_interactive">Clear</a>'
      )
    end
  end
end
