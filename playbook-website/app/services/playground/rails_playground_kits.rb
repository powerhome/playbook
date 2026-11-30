# frozen_string_literal: true

module Playground
  module RailsPlaygroundKits
    POC_KITS = %w[
      button
      badge
      caption
      icon
      title
      card
      flex
      checkbox
      text_input
      dialog
      dropdown
      body
      detail
      hashtag
      highlight
      icon_circle
      icon_value
      image
      label_pill
      label_value
      link
      pill
      source
      title_count
      title_detail
      background
      bread_crumbs
      button_toolbar
      container
      layout
      list
      nav
      pagination
      table
      timeline
      date
      date_range_inline
      date_range_stacked
      date_stacked
      date_time
      date_time_stacked
      date_year_stacked
      time
      time_range_inline
      time_stacked
      timestamp
      weekday_stacked
      avatar
      contact
      home_address_street
      multiple_users
      multiple_users_stacked
      online_status
      person
      person_contact
      user
      user_badge
    ].freeze

    MOCK_DATA_KITS = %w[advanced_table full_screen].freeze

    # Root kits the preview builds from server-side data instead of user props.
    # They cannot be nested as children.
    SERVER_DATA_KITS = %w[pagination].freeze

    # Full kit paths allowed as nested pb_rails / JSX children (not just the root segment).
    ALLOWED_CHILD_KITS = (
      (POC_KITS - SERVER_DATA_KITS) + %w[
        card/card_header
        card/card_body
        card/card_footer
        dialog/dialog_header
        dialog/dialog_body
        dialog/dialog_footer
        flex/flex_item
        bread_crumbs/bread_crumb_item
        currency
        layout/body
        layout/footer
        layout/header
        layout/item
        layout/sidebar
        list/item
        nav/item
        table/table_body
        table/table_cell
        table/table_head
        table/table_header
        table/table_row
        timeline/item
      ]
    ).freeze

    def self.allowed_child_kit?(kit_name)
      ALLOWED_CHILD_KITS.include?(kit_name.to_s)
    end
  end
end
