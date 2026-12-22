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
      currency
      dashboard_value
      distribution_bar
      empty_state
      icon_stat_value
      legend
      loading_inline
      progress_pills
      progress_simple
      progress_step
      section_separator
      skeleton_loading
      stat_change
      stat_value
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
      date_picker
      time_picker
      multi_level_select
      filter
      passphrase
      advanced_table
      circle_icon_button
      collapsible
      copy_button
      draggable
      fixed_confirmation_toast
      message
      overlay
      popover
      tooltip
      file_upload
      rich_text_editor
      pb_bar_graph
      pb_circle_chart
      pb_gauge_chart
      pb_line_graph
      form_group
      form_pill
      phone_number_input
      radio
      select
      selectable_card
      selectable_card_icon
      selectable_icon
      selectable_list
      star_rating
      textarea
      toggle
    ].freeze

    # Props whose hashes go to a JavaScript library as written (Highcharts
    # options), so their keys stay as written: xAxis, plotOptions, series data.
    # Same map as VERBATIM_KEY_PROPS in RailsCodeGenerator.ts.
    VERBATIM_KEY_PROPS = {
      "pb_bar_graph" => %w[options],
      "pb_circle_chart" => %w[options],
      "pb_gauge_chart" => %w[options],
      "pb_line_graph" => %w[options],
    }.freeze

    MOCK_DATA_KITS = %w[full_screen].freeze

    # Root kits the preview builds from server-side data instead of user props.
    # They cannot be nested as children.
    SERVER_DATA_KITS = %w[pagination advanced_table].freeze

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
        progress_step/progress_step_item
        collapsible/collapsible_main
        collapsible/collapsible_content
        draggable/draggable_container
        draggable/draggable_item
        message/message_mention
      ]
    ).freeze

    def self.verbatim_key_prop?(kit_name, prop_name)
      VERBATIM_KEY_PROPS.fetch(kit_name.to_s, []).include?(prop_name.to_s)
    end

    def self.allowed_child_kit?(kit_name)
      ALLOWED_CHILD_KITS.include?(kit_name.to_s)
    end
  end
end
