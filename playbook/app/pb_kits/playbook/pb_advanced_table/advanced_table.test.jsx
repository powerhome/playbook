import React, {useState} from "react"
import { fireEvent, render, screen, waitFor, settleAsyncUpdates } from "../utilities/test-utils"

import { AdvancedTable } from "playbook-ui/advanced-table"
import { Pill } from "playbook-ui"
import { buildGroupSeparatorInsets } from "./Utilities/RowUtils"

global.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const MOCK_DATA = [
  {
    year: "2021",
    quarter: null,
    month: null,
    day: null,
    newEnrollments: "20",
    scheduledMeetings: "10",
    children: [
      {
        year: "2021",
        quarter: "Q1",
        month: null,
        day: null,
        newEnrollments: "2",
        scheduledMeetings: "35",
      },
    ],
  },
  {
    year: "2022",
    quarter: null,
    month: null,
    day: null,
    newEnrollments: "20",
    scheduledMeetings: "10",
    children: [
      {
        year: "2022",
        quarter: "Q1",
        month: null,
        day: null,
        newEnrollments: "2",
        scheduledMeetings: "35",
      },
    ],
  },
]

const MOCK_DATA_LOADING = [
  {
    year: "2021",
    quarter: null,
    month: null,
    day: null,
    newEnrollments: "20",
    scheduledMeetings: "10",
    children: [],
  },
  {
    year: "2022",
    quarter: null,
    month: null,
    day: null,
    newEnrollments: "20",
    scheduledMeetings: "10",
    children: [
      {
        year: "2022",
        quarter: "Q1",
        month: null,
        day: null,
        newEnrollments: "2",
        scheduledMeetings: "35",
      },
    ],
  },
]

const MOCK_DATA_WITH_ID = [
  {
    id: "1",
    year: "2021",
    quarter: null,
    month: null,
    day: null,
    newEnrollments: "20",
    scheduledMeetings: "10",
  },
  {
    id: "2", 
    year: "2022",
    quarter: null,
    month: null,
    day: null,
    newEnrollments: "25",
    scheduledMeetings: "15",
  },
  {
    id: "3",
    year: "2023", 
    quarter: null,
    month: null,
    day: null,
    newEnrollments: "30",
    scheduledMeetings: "20",
  },
]

const MOCK_DATA_NO_SUBROWS = [
  {
    year: "2021",
    quarter: null,
    month: null,
    day: null,
    newEnrollments: "20",
    scheduledMeetings: "10",
    attendanceRate: "51%",
    completedClasses: "3",
    classCompletionRate: "33%",
    graduatedStudents: "19",
    children: [],
  },
  {
    year: "2022",
    quarter: null,
    month: null,
    day: null,
    newEnrollments: "25",
    scheduledMeetings: "17",
    attendanceRate: "75%",
    completedClasses: "5",
    classCompletionRate: "45%",
    graduatedStudents: "32",
    children: [],
  },
  {
    year: "2023",
    quarter: null,
    month: null,
    day: null,
    newEnrollments: "30",
    scheduledMeetings: "22",
    attendanceRate: "80%",
    completedClasses: "7",
    classCompletionRate: "55%",
    graduatedStudents: "45",
    children: [],
  },
]

const columnDefinitions = [
  {
    accessor: "year",
    label: "Year",
    cellAccessors: ["quarter", "month", "day"],
  },
  {
    accessor: "newEnrollments",
    label: "New Enrollments",
  },
  {
    accessor: "scheduledMeetings",
    label: "Scheduled Meetings",
  },
]

const columnDefinitionsSort = [
  {
    accessor: "year",
    label: "Year",
    cellAccessors: ["quarter", "month", "day"],
  },
  {
    accessor: "newEnrollments",
    label: "New Enrollments",
    enableSort: true,
  },
  {
    accessor: "scheduledMeetings",
    label: "Scheduled Meetings",
  },
];

const columnDefinitionsCustomRenderer = [
  {
    accessor: "year",
    label: "Year",
    cellAccessors: ["quarter", "month", "day"],
  },
  {
    accessor: "newEnrollments",
    label: "New Enrollments",
    customRenderer: (row, value) => (
      <Pill text={value} 
          variant="success"    
      />
    ),
  },
  {
    accessor: "scheduledMeetings",
    label: "Scheduled Meetings",
  },
]


const subRowHeaders = ["Quarter"]

const testId = "advanced_table"

const AdvancedTableExpandControl = () => {
  const [expanded, setExpanded] = useState({'0': true})

  const expandedControl = {
    value: expanded,
    onChange: setExpanded,
  }

return (
  <div>
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        expandedControl={expandedControl}
        tableData={MOCK_DATA}
    />
  </div>
)
}

const AdvancedTableSortControl = () => {
  const [isSortDesc, setIsSortDesc] = useState({desc: false})

  const sortControl = {
    value: isSortDesc,
    onChange: setIsSortDesc,
  }

return (
  <div>
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{testid: testId}}
        sortControl={sortControl}
        tableData={MOCK_DATA}
    >
        <AdvancedTable.Header enableSorting />
        <AdvancedTable.Body />
      </AdvancedTable>
  </div>
)
}

const tableOptions = {
  initialState: {
      sorting: [
        {
          id: "year",
          desc: true,
        },
      ],
    },
}

const tableProps = {
  container: false,
  sticky: true
}

test("Generates default kit and classname", () => {
  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  )

  const kit = screen.getByTestId(testId)
  expect(kit).toBeInTheDocument()
  expect(kit).toHaveClass('pb_advanced_table')
})

test("Generates aria label", () => {
  render(
    <AdvancedTable
        aria={{label:testId}}
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  )

  const kit = screen.getByTestId(testId)
  expect(kit).toHaveAttribute('aria-label', testId)
})

test("Row toggle button exists and toggles subrows open and closed", () => {
  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  )

  const kit = screen.getByTestId(testId)
  const rowButton = kit.querySelector(".gray-icon.expand-toggle-icon")
  expect(rowButton).toBeInTheDocument()
  const subRow1 = kit.querySelector(".pb-bg-row-white.depth-sub-row-1")
  expect(subRow1).not.toBeInTheDocument()
  fireEvent.click(rowButton)
  const subRow = kit.querySelector(".pb-bg-row-white.depth-sub-row-1")
  expect(subRow).toBeInTheDocument()
})

test("toggleExpansionAll button exists and toggles subrows open and closed", async () => {
  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  )

  const kit = screen.getByTestId(testId);
  const toggleButton = kit.querySelector(".gray-icon.toggle-all-icon");
  expect(toggleButton).toBeInTheDocument();

  const subRow1 = kit.querySelector(".pb-bg-row-white.depth-sub-row-1");
  expect(subRow1).not.toBeInTheDocument();

  fireEvent.click(toggleButton);

  await waitFor(() => {
    const subRow = kit.querySelector(".pb-bg-row-white.depth-sub-row-1");
    expect(subRow).toBeInTheDocument();
  })
})


test("loading state + initialLoadingRowsCount prop", () => {
  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        initialLoadingRowsCount={13}
        loading
        tableData={MOCK_DATA}
    />
  )

  const kit = screen.getByTestId(testId)
  const table = kit.querySelector('table')
  expect(table).toHaveClass('pb_table table-sm table-responsive-none table-card data_table ns_tabular content-loading')

  const tableBody = kit.querySelector('tbody')
  const tableRows = tableBody.getElementsByTagName('tr')
  expect(tableRows).toHaveLength(13)
})

test("subRowHeaders are rendered", () => {
  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    >
      <AdvancedTable.Header />
      <AdvancedTable.Body subRowHeaders={subRowHeaders}/>
    </AdvancedTable>
    )

  const kit = screen.getByTestId(testId)

  const rowButton = kit.querySelector(".gray-icon.expand-toggle-icon")
  fireEvent.click(rowButton)
  
  const subRowHeader = kit.querySelector(".custom-row.bg-silver")
  expect(subRowHeader).toBeInTheDocument()
})

test("expandControl prop works as expected", () => {
  render (<AdvancedTableExpandControl/>)

  const kit = screen.getByTestId(testId)
  const subRow = kit.querySelector(".pb-bg-row-white.depth-sub-row-1")
  expect(subRow).toBeInTheDocument()
})

test("tableOptions prop functions as expected", () => {
  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
        tableOptions={tableOptions}
    />
  )

  const kit = screen.getByTestId(testId)
  const row1 = kit.getElementsByTagName('tr')[1]
  
  expect(row1.id).toBe("1-1-0-row")
})

test("tableProps prop functions as expected", () => {
  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
        tableProps={tableProps}
    />
  )

  const kit = screen.getByTestId(testId)
  const table = kit.querySelector('table')
  expect(table).toHaveClass("pb_table table-sm table-responsive-none data_table sticky-header ns_tabular")
  expect(kit).toHaveClass("advanced-table-sticky-header")
})

test("sticky header with column visibility control offsets layout heights", async () => {
  const columnDefsWithIds = columnDefinitions.map((col) => ({
    ...col,
    id: col.accessor,
  }))

  render(
    <AdvancedTable
        columnDefinitions={columnDefsWithIds}
        columnVisibilityControl={{ default: true }}
        data={{ testid: testId }}
        responsive="none"
        tableData={MOCK_DATA}
        tableProps={{ sticky: true }}
    />
  )

  const kit = screen.getByTestId(testId)
  expect(kit).toHaveClass("advanced-table-sticky-header")
  expect(kit).not.toHaveClass("hidden-action-bar")

  const actionBar = kit.querySelector(".row-selection-actions-card.show-action-card")
  expect(actionBar).toBeInTheDocument()

  await waitFor(() => {
    expect(kit.style.getPropertyValue("--advanced-table-action-bar-height")).toMatch(/^\d+px$/)
  })
})

test("sticky header without column visibility control keeps zero action bar offset", async () => {
  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        responsive="none"
        tableData={MOCK_DATA}
        tableProps={{ sticky: true }}
    />
  )

  const kit = screen.getByTestId(testId)
  expect(kit).toHaveClass("advanced-table-sticky-header")
  expect(kit).not.toHaveClass("hidden-action-bar")

  await waitFor(() => {
    expect(kit.style.getPropertyValue("--advanced-table-action-bar-height")).toBe("0px")
  })
})

test("enableExpansionIcon changes icon", () => {
  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
        tableProps={tableProps}
        toggleExpansionIcon= "chevron-up"
    />
  )

  const kit = screen.getByTestId(testId)
  const tableHead = kit.querySelector('table')
  const toggleIcon = tableHead.querySelector(".pb_custom_icon")
  expect(toggleIcon).toBeInTheDocument()
})

test("sortIcon changes icon", () => {
  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
        tableProps={tableProps}
    >
      <AdvancedTable.Header 
          enableSorting
          sortIcon= {["chevron-up","chevron-down"]}
      />
      <AdvancedTable.Body />
    </AdvancedTable>
  )

  const kit = screen.getByTestId(testId)
  const sortIcon = kit.querySelector('.sort-button-icon')
  const icon = sortIcon.querySelector(".pb_custom_icon")
  expect(icon).toBeInTheDocument()
})

test("Sort icon renders with enableSorting + sortControl works as expected", () => {
  render (<AdvancedTableSortControl/>)

  const kit = screen.getByTestId(testId)
  const sortIcon = kit.querySelector(".sort-button-icon")
  expect(sortIcon).toBeInTheDocument()

  const row1 = kit.getElementsByTagName('tr')[1]
  
  expect(row1.id).toBe("1-1-0-row")
})

test("sort button exists and sorts column data", () => {
  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    >
      <AdvancedTable.Header enableSorting />
      <AdvancedTable.Body />
    </AdvancedTable>
  )

  const kit = screen.getByTestId(testId)

  const sortButton= kit.querySelector(".pb_flex_kit.pb_flex_kit_orientation_row.pb_flex_kit_justify_content_between.pb_flex_kit_align_items_top.pb_flex_kit_spacing_none.pl_xxs.cursor_pointer.header-sort-button.pb_th_link.false")
  expect(sortButton).toBeInTheDocument()

  const row1 = kit.getElementsByTagName('tr')[1]
  
  expect(row1.id).toBe("0-0-0-row")
  fireEvent.click(sortButton)

  const row2 = kit.getElementsByTagName('tr')[2]
  expect(row2.id).toBe("0-0-0-row")
})

test("sortParentOnly sorts only parent rows and keeps children grouped under parent", () => {
  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        sortParentOnly
        tableData={MOCK_DATA}
    >
      <AdvancedTable.Header enableSorting />
      <AdvancedTable.Body />
    </AdvancedTable>
  )

  const kit = screen.getByTestId(testId)
  const sortButton = kit.querySelector(".header-sort-button.pb_th_link")
  expect(sortButton).toBeInTheDocument()

  const tbody = kit.querySelector('tbody')
  const rowsBefore = tbody.getElementsByTagName('tr')
  expect(rowsBefore[0]).toHaveTextContent('2021')

  fireEvent.click(sortButton)

  const rowsAfter = tbody.getElementsByTagName('tr')
  expect(rowsAfter[0]).toHaveTextContent('2022')

  const expandButton = kit.querySelector(".gray-icon.expand-toggle-icon")
  fireEvent.click(expandButton)

  const rowsExpanded = tbody.getElementsByTagName('tr')
  expect(rowsExpanded.length).toBeGreaterThan(1)
  expect(rowsExpanded[1]).toHaveTextContent('Q1')
})

test("Generates Table.Header default + custom classname", () => {
  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    >
      <AdvancedTable.Header className="custom-header" />
      <AdvancedTable.Body />

    </AdvancedTable>
  )

  const kit = screen.getByTestId(testId)
  const tableHeader = kit.querySelector('thead')
  expect(tableHeader).toHaveClass('pb_advanced_table_header custom-header')
})

test("Generates Table.Body default + custom classname", () => {
  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    >
      <AdvancedTable.Header />
      <AdvancedTable.Body className="custom-body-classname"/>

    </AdvancedTable>
  )

  const kit = screen.getByTestId(testId)
  const tableHeader = kit.querySelector('tbody')
  expect(tableHeader).toHaveClass('pb_advanced_table_body custom-body-classname')
})

test("inlineRowLoading prop renders inline loading if true", () => {
  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        inlineRowLoading
        tableData={MOCK_DATA_LOADING}
    />
  )

  const kit = screen.getByTestId(testId)
  const rowButton = kit.querySelector(".gray-icon.expand-toggle-icon")
  expect(rowButton).toBeInTheDocument()
  fireEvent.click(rowButton)
  const inlineLoading = kit.querySelector(".pb_custom_icon")
  expect(inlineLoading).toBeInTheDocument()
})

test("persistToggleExpansionButton prop shows header toggle when inlineRowLoading is true", () => {
  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        enableToggleExpansion="all"
        inlineRowLoading
        persistToggleExpansionButton
        tableData={MOCK_DATA_NO_SUBROWS}
    />
  )

  const kit = screen.getByTestId(testId)
  const headerToggleButton = kit.querySelector(".gray-icon.toggle-all-icon")
  expect(headerToggleButton).toBeInTheDocument()
})

test("responsive prop functions as expected", () => {
  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        responsive="scroll"
        tableData={MOCK_DATA}
        tableProps={tableProps}
    />
  )

  const kit = screen.getByTestId(testId)
  expect(kit).toHaveClass("pb_advanced_table advanced-table-responsive-scroll")
})

test("responsive none prop functions as expected", () => {
  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        responsive="none"
        tableData={MOCK_DATA}
        tableProps={tableProps}
    />
  )

  const kit = screen.getByTestId(testId)
  expect(kit).toHaveClass("pb_advanced_table advanced-table-responsive-none")
})

test("customRenderer prop functions as expected", () => {
  render(
    <AdvancedTable
        columnDefinitions={columnDefinitionsCustomRenderer}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  )

  const kit = screen.getByTestId(testId)
  const pill = kit.querySelector(".pb_pill_kit_success_lowercase")
  expect(pill).toBeInTheDocument()
})

test("pinnedRows prop renders top pinned rows at top", () => {
  const pinnedRowsControl = {
    value: { top: ["1", "3"] },
    onChange: jest.fn()
  }

  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        pinnedRows={pinnedRowsControl}
        tableData={MOCK_DATA_WITH_ID}
    />
  )

  const kit = screen.getByTestId(testId)
  const pinnedRows = kit.querySelectorAll(".pinned-row")
  
  expect(pinnedRows).toHaveLength(2)
  
  const firstPinnedRow = pinnedRows[0]
  expect(firstPinnedRow).toHaveStyle("position: sticky")
  expect(firstPinnedRow).toHaveStyle("background-color: rgb(255, 255, 255)")
})

test("pinnedRows prop renders bottom pinned rows at bottom", () => {
  const pinnedRowsControl = {
    value: { bottom: ["1", "3"] },
    onChange: jest.fn()
  }

  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        pinnedRows={pinnedRowsControl}
        tableData={MOCK_DATA_WITH_ID}
    />
  )

  const kit = screen.getByTestId(testId)
  const pinnedRows = kit.querySelectorAll(".pinned-row-bottom")
  
  expect(pinnedRows).toHaveLength(2)
  
  const lastPinnedRow = pinnedRows[0]
  expect(lastPinnedRow).toHaveStyle("position: sticky")
  expect(lastPinnedRow).toHaveStyle("background-color: rgb(255, 255, 255)")
})

test("columnStyling.headerAlignment aligns header as expected", () => {
  const styledColumnDefs = [
    {
      accessor: "year",
      label: "Year",
      cellAccessors: ["quarter", "month", "day"],
    },
    {
      accessor: "newEnrollments",
      label: "New Enrollments",
      columnStyling: { headerAlignment: "left" },
    },
    {
      accessor: "scheduledMeetings",
      label: "Scheduled Meetings",
    },
  ];

  render(
    <AdvancedTable
        columnDefinitions={styledColumnDefs}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  );

  const headerCell = screen.getByText("New Enrollments").closest("th");
  expect(headerCell).toHaveAttribute("align", "left");
});

test("columnStyling.cellAlignment sets each <td> align attribute as expected", () => {
  const styledColumnDefs = [
    {
      accessor: "year",
      label: "Year",
      cellAccessors: ["quarter", "month", "day"],
    },
    {
      accessor: "newEnrollments",
      label: "New Enrollments",
      columnStyling: { cellAlignment: "left" },
    },
    {
      accessor: "scheduledMeetings",
      label: "Scheduled Meetings",
    },
  ];

  render(
    <AdvancedTable
        columnDefinitions={styledColumnDefs}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  );

  const firstEnrollmentCell = screen.getAllByText("20")[0].closest("td");
  expect(firstEnrollmentCell).toHaveAttribute("align", "left");
});

test("columnStyling.cellPadding sets cell padding", () => {
  const styledColumnDefs = [
    {
      accessor: "year",
      label: "Year",
      cellAccessors: ["quarter", "month", "day"],
    },
    {
      accessor: "newEnrollments",
      label: "New Enrollments",
      columnStyling: { cellPadding: "none" },
    },
    {
      accessor: "scheduledMeetings",
      label: "Scheduled Meetings",
    },
  ];

  render(
    <AdvancedTable
        columnDefinitions={styledColumnDefs}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  );

  const firstEnrollmentCell = screen.getAllByText("20")[0].closest("td");
  expect(firstEnrollmentCell).toHaveClass('p_none')
});

test("columnStyling minWidth, width, and maxWidth apply to header and body cells", () => {
  const styledColumnDefs = [
    {
      accessor: "year",
      label: "Year",
      cellAccessors: ["quarter", "month", "day"],
      columnStyling: { minWidth: 240, width: 260, maxWidth: 400 },
    },
    {
      accessor: "newEnrollments",
      label: "New Enrollments",
    },
    {
      accessor: "scheduledMeetings",
      label: "Scheduled Meetings",
    },
  ];

  render(
    <AdvancedTable
        columnDefinitions={styledColumnDefs}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  );

  const yearHeader = screen.getByText("Year").closest("th");
  expect(yearHeader).toHaveStyle({ minWidth: "240px", width: "260px", maxWidth: "400px" });

  const yearCell = screen.getAllByText("2021")[0].closest("td");
  expect(yearCell).toHaveStyle({ minWidth: "240px", width: "260px", maxWidth: "400px" });
});

test("columnStyling width only locks minWidth and maxWidth to the same value", () => {
  const styledColumnDefs = [
    {
      accessor: "year",
      label: "Year",
      cellAccessors: ["quarter", "month", "day"],
      columnStyling: { width: 128 },
    },
    {
      accessor: "newEnrollments",
      label: "New Enrollments",
    },
    {
      accessor: "scheduledMeetings",
      label: "Scheduled Meetings",
    },
  ];

  render(
    <AdvancedTable
        columnDefinitions={styledColumnDefs}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  );

  const yearHeader = screen.getByText("Year").closest("th");
  expect(yearHeader).toHaveStyle({
    width: "128px",
    minWidth: "128px",
    maxWidth: "128px",
  });
});

test("columnDefinitions size only locks minSize and maxSize to the same value", () => {
  const styledColumnDefs = [
    {
      accessor: "year",
      label: "Year",
      cellAccessors: ["quarter", "month", "day"],
    },
    {
      accessor: "newEnrollments",
      label: "New Enrollments",
      size: 200,
    },
    {
      accessor: "scheduledMeetings",
      label: "Scheduled Meetings",
    },
  ];

  render(
    <AdvancedTable
        columnDefinitions={styledColumnDefs}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  );

  const enrollmentsHeader = screen.getByText("New Enrollments").closest("th");
  expect(enrollmentsHeader).toHaveStyle({
    width: "200px",
    minWidth: "200px",
    maxWidth: "200px",
  });
});

test("columnDefinitions size, minSize, and maxSize apply layout styles", () => {
  const styledColumnDefs = [
    {
      accessor: "year",
      label: "Year",
      cellAccessors: ["quarter", "month", "day"],
    },
    {
      accessor: "newEnrollments",
      label: "New Enrollments",
      size: 180,
      minSize: 160,
      maxSize: 320,
    },
    {
      accessor: "scheduledMeetings",
      label: "Scheduled Meetings",
    },
  ];

  render(
    <AdvancedTable
        columnDefinitions={styledColumnDefs}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  );

  const enrollmentsHeader = screen.getByText("New Enrollments").closest("th");
  expect(enrollmentsHeader).toHaveStyle({
    width: "180px",
    minWidth: "160px",
    maxWidth: "320px",
  });

  const enrollmentsCell = screen.getAllByText("20")[0].closest("td");
  expect(enrollmentsCell).toHaveStyle({
    width: "180px",
    minWidth: "160px",
    maxWidth: "320px",
  });
});

test("columnStyling.fontColor sets cell font color", () => {
  const styledColumnDefs = [
    {
      accessor: "year",
      label: "Year",
      cellAccessors: ["quarter", "month", "day"],
    },
    {
      accessor: "newEnrollments",
      label: "New Enrollments",
      columnStyling: { fontColor: "rgb(65, 45, 180)" },
    },
    {
      accessor: "scheduledMeetings",
      label: "Scheduled Meetings",
    },
  ];

  render(
    <AdvancedTable
        columnDefinitions={styledColumnDefs}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  );

  const firstEnrollmentCell = screen.getAllByText("20")[0].closest("td");
  expect(firstEnrollmentCell).toHaveStyle({ color: "rgb(65, 45, 180)" });
});

test("columnStyling.fontColor works with background color", () => {
  const styledColumnDefs = [
    {
      accessor: "year",
      label: "Year",
      cellAccessors: ["quarter", "month", "day"],
    },
    {
      accessor: "newEnrollments",
      label: "New Enrollments",
      columnStyling: { 
        cellBackgroundColor: (row) => row.newEnrollments > 20 ? "success_secondary" : "warning_secondary",
        fontColor: "rgb(255, 255, 255)"
      },
    },
    {
      accessor: "scheduledMeetings",
      label: "Scheduled Meetings",
    },
  ];

  render(
    <AdvancedTable
        columnDefinitions={styledColumnDefs}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  );

  const firstEnrollmentCell = screen.getAllByText("20")[0].closest("td");
  expect(firstEnrollmentCell).toHaveStyle({ color: "rgb(255, 255, 255)" });
});

test("renders virtualized table rows and header", () => {
  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        tableData={MOCK_DATA_WITH_ID}
        virtualizedRows
    />
  )

  const kit = screen.getByTestId(testId)

  const virtualizedHeader = kit.querySelector('.virtualized-header-row-header')
  expect(virtualizedHeader).toBeInTheDocument()

  const virtualizedRows = kit.querySelectorAll('.virtualized-table-row')
  expect(virtualizedRows.length).toBeLessThan(MOCK_DATA_WITH_ID.length)
})

test("rowStyling prop works as expected", () => {
  const rowStyling = [
  {
    rowId: "1",
    backgroundColor: "rgb(255, 255, 255)",
    fontColor: "rgb(0, 0, 0)",
    fontWeight: "bold",
  },
  {
    rowId: "2",
    fontWeight: "regular",
  },
];

  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        rowStyling={rowStyling}
        tableData={MOCK_DATA_WITH_ID}
    />
  )

  const kit = screen.getByTestId(testId)
  const tableBody = kit.querySelector('tbody')
  const row1 = tableBody.querySelector('tr:nth-child(1)') 
  expect(row1).toHaveStyle({backgroundColor: "rgb(255, 255, 255)", color: "rgb(0, 0, 0)"})
  expect(row1).toHaveStyle({fontWeight: "700"})
  const row2 = tableBody.querySelector('tr:nth-child(2)')
  expect(row2).toHaveStyle({fontWeight: "400"})
})

test("rowStyling fontWeight applies to expandable rows", () => {
  const rowStyling = [
    {
      rowId: "1",
      fontWeight: "bold",
    },
  ];

  const tableData = [
    {
      id: "1",
      year: "2021",
      quarter: null,
      month: null,
      day: null,
      newEnrollments: "20",
      scheduledMeetings: "10",
      children: [
        {
          id: "1-1",
          year: "2021",
          quarter: "Q1",
          month: null,
          day: null,
          newEnrollments: "2",
          scheduledMeetings: "35",
        },
      ],
    },
  ];

  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        rowStyling={rowStyling}
        tableData={tableData}
    />
  )

  const kit = screen.getByTestId(testId)
  const tableBody = kit.querySelector('tbody')
  const expandableRow = tableBody.querySelector('tr:nth-child(1)')
  expect(expandableRow).toHaveStyle({fontWeight: "700"})
})

test("rowStyling prop to allow padding control", () => {
  const rowStyling = [
  {
    rowId: "1",
    cellPadding: "lg"
  },
];

  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        rowStyling={rowStyling}
        tableData={MOCK_DATA_WITH_ID}
    />
  )

  const kit = screen.getByTestId(testId)
  const tableBody = kit.querySelector('tbody')
  const row1 = tableBody.querySelector('tr:nth-child(1)') 
   const cells = row1.querySelectorAll("td");
  cells.forEach((cell) => {
    expect(cell.classList.contains("p_lg")).toBe(true);
  });
})

test("Sort icon renders with enableSort on individual columns", () => {
  render(
    <AdvancedTable
        columnDefinitions={columnDefinitionsSort}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  );

  const kit = screen.getByTestId(testId);
  const sortIcon = kit.querySelector(".sort-button-icon");
  expect(sortIcon).toBeInTheDocument();
  const sortButton = kit.querySelector(".header-sort-secondary-columns");
  expect(sortButton).toBeInTheDocument();
});

test("columnStyling.backgroundColor works as excpected", () => {
  const styledColumnDefs = [
    {
      accessor: "year",
      label: "Year",
      cellAccessors: ["quarter", "month", "day"],
    },
    {
      accessor: "newEnrollments",
      label: "New Enrollments",
      columnStyling: { 
        cellBackgroundColor: "rgb(250, 225, 230)",
      },
    },
    {
      accessor: "scheduledMeetings",
      label: "Scheduled Meetings",
    },
  ];

  render(
    <AdvancedTable
        columnDefinitions={styledColumnDefs}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  );

  const firstEnrollmentCell = screen.getAllByText("20")[0].closest("td");
  expect(firstEnrollmentCell).toHaveStyle({ backgroundColor: "rgb(250, 225, 230)" });
});

test("columnStyling.cellBackgroundColor works as expected with function", () => {
  const styledColumnDefs = [
    {
      accessor: "year",
      label: "Year",
      cellAccessors: ["quarter", "month", "day"],
    },
    {
      accessor: "newEnrollments",
      label: "New Enrollments",
      columnStyling:{
        cellBackgroundColor: (row) => row.original.newEnrollments > 15 ? "rgb(225, 245, 230)" : "rgb(250, 225, 230)",
        fontColor: (row) => row.original.newEnrollments > 15 ? "rgb(25, 110, 60)" : "rgb(180, 40, 55)",
      },    
    },
    {
      accessor: "scheduledMeetings",
      label: "Scheduled Meetings",
    },
  ];

  render(
    <AdvancedTable
        columnDefinitions={styledColumnDefs}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  );

  const firstEnrollmentCell = screen.getAllByText("20")[0].closest("td");
  expect(firstEnrollmentCell).toHaveStyle({ backgroundColor: "rgb(225, 245, 230)", color: "rgb(25, 110, 60)" });
}); 

test("columnStyling.headerBackgroundColor works as excpected", () => {
  const styledColumnDefs = [
    {
      accessor: "year",
      label: "Year",
      cellAccessors: ["quarter", "month", "day"],
    },
    {
      accessor: "newEnrollments",
      label: "New Enrollments",
      columnStyling: { 
        headerBackgroundColor: "rgb(250, 225, 230)",
      },
    },
    {
      accessor: "scheduledMeetings",
      label: "Scheduled Meetings",
    },
  ];

  render(
    <AdvancedTable
        columnDefinitions={styledColumnDefs}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  );

  const firstEnrollmentHeader = screen.getAllByText("New Enrollments")[0].closest("th");
  expect(firstEnrollmentHeader).toHaveStyle({ backgroundColor: "rgb(250, 225, 230)" });
});

test("columnStyling.headerFontColor works as excpected", () => {
  const styledColumnDefs = [
    {
      accessor: "year",
      label: "Year",
      cellAccessors: ["quarter", "month", "day"],
    },
    {
      accessor: "newEnrollments",
      label: "New Enrollments",
      columnStyling: { 
        headerFontColor: "rgb(255, 255, 255)",
      },
    },
    {
      accessor: "scheduledMeetings",
      label: "Scheduled Meetings",
    },
  ];

  render(
    <AdvancedTable
        columnDefinitions={styledColumnDefs}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  );

  const firstEnrollmentHeader = screen.getAllByText("New Enrollments")[0].closest("th");
  expect(firstEnrollmentHeader).toHaveStyle({ color: "rgb(255, 255, 255)" });
});

test("cascadeCollapse=false (default) preserves existing behavior when parent is re-expanded", () => {
  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  )

  const kit = screen.getByTestId(testId)
  const getParentExpandButton = () => kit.querySelector("tbody tr .gray-icon.expand-toggle-icon")
  const parentButton = getParentExpandButton()
  expect(parentButton).toBeInTheDocument()
  fireEvent.click(parentButton)
  let subRow = kit.querySelector(".pb-bg-row-white.depth-sub-row-1")
  expect(subRow).toBeInTheDocument()
  fireEvent.click(getParentExpandButton())
  subRow = kit.querySelector(".pb-bg-row-white.depth-sub-row-1")
  expect(subRow).not.toBeInTheDocument()
  fireEvent.click(getParentExpandButton())
  subRow = kit.querySelector(".pb-bg-row-white.depth-sub-row-1")
  expect(subRow).toBeInTheDocument()
})

test("cascadeCollapse=true collapses all descendants when parent is collapsed", () => {
  render(
    <AdvancedTable
        cascadeCollapse
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  )

  const kit = screen.getByTestId(testId)
  const getParentExpandButton = () => kit.querySelector("tbody tr .gray-icon.expand-toggle-icon")
  const parentButton = getParentExpandButton()
  expect(parentButton).toBeInTheDocument()
  fireEvent.click(parentButton)
  expect(kit.querySelector(".depth-sub-row-1")).toBeInTheDocument()
  fireEvent.click(getParentExpandButton())
  expect(kit.querySelector(".depth-sub-row-1")).not.toBeInTheDocument()
  fireEvent.click(getParentExpandButton())
  expect(kit.querySelector(".depth-sub-row-1")).toBeInTheDocument()
})

test("cascadeCollapse=true with header toggle all: collapse all then expand all shows only direct children", async () => {
  render(
    <AdvancedTable
        cascadeCollapse
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  )

  const kit = screen.getByTestId(testId)
  const toggleAllButton = kit.querySelector(".gray-icon.toggle-all-icon")
  expect(toggleAllButton).toBeInTheDocument()
  fireEvent.click(toggleAllButton)
  await waitFor(() => {
    expect(kit.querySelector(".depth-sub-row-1")).toBeInTheDocument()
  })
  fireEvent.click(toggleAllButton)
  await waitFor(() => {
    expect(kit.querySelector(".depth-sub-row-1")).not.toBeInTheDocument()
  })
  fireEvent.click(toggleAllButton)
  await waitFor(() => {
    expect(kit.querySelector(".depth-sub-row-1")).toBeInTheDocument()
  })
})

test("pagination does not render section separators by default", () => {
  const { container } = render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        pagination
        paginationProps={{ pageSize: 1 }}
        tableData={MOCK_DATA}
    />
  )

  expect(container.querySelectorAll(".pb_paginate")).toHaveLength(2)
  expect(container.querySelectorAll(".pb_section_separator_kit")).toHaveLength(0)
})

test("paginationProps.sectionSeparator renders separators for top and bottom pagination", () => {
  const { container } = render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        pagination
        paginationProps={{ pageSize: 1, sectionSeparator: true }}
        tableData={MOCK_DATA}
        tableProps={{ container: false }}
    />
  )

  const paginations = container.querySelectorAll(".pb_paginate")
  const separators = container.querySelectorAll(".pb_section_separator_kit")

  expect(paginations).toHaveLength(2)
  expect(separators).toHaveLength(3)
  expect(paginations[0]).toHaveClass("ml_lg")
  expect(paginations[0]).toHaveClass("py_xs")
  expect(paginations[1]).toHaveClass("ml_lg")
  expect(paginations[1]).toHaveClass("py_xs")
  expect(separators[0].nextElementSibling).toBe(paginations[0])
  expect(paginations[0].nextElementSibling).toBe(separators[1])
  expect(separators[2].nextElementSibling).toBe(paginations[1])
})

const groupedColumnDefinitions = [
  {
    accessor: "year",
    label: "Year",
  },
  {
    label: "Enrollment Data",
    columns: [
      {
        accessor: "newEnrollments",
        label: "New Enrollments",
      },
      {
        accessor: "scheduledMeetings",
        label: "Scheduled Meetings",
      },
    ],
  },
  {
    accessor: "attendanceRate",
    label: "Attendance Rate",
  },
  {
    label: "Performance Data",
    columns: [
      {
        accessor: "completedClasses",
        label: "Completed Classes",
      },
      {
        accessor: "graduatedStudents",
        label: "Graduated Students",
      },
    ],
  },
  {
    accessor: "classCompletionRate",
    label: "Difference",
  },
]

const headerWithText = (row, text) => (
  [...row.querySelectorAll("th")].find((cell) => cell.textContent.includes(text))
)

test("parentless subheaders get last-header-cell without a placeholder parent", () => {
  render(
    <AdvancedTable
        columnDefinitions={groupedColumnDefinitions}
        data={{ testid: testId }}
        enableToggleExpansion="none"
        tableData={MOCK_DATA_NO_SUBROWS}
    />
  )

  const kit = screen.getByTestId(testId)
  const [topRow, subheaderRow] = kit.querySelectorAll("thead tr")
  const topCells = topRow.querySelectorAll("th")

  expect(headerWithText(subheaderRow, "Year")).not.toHaveClass("last-header-cell")
  expect(headerWithText(subheaderRow, "New Enrollments")).not.toHaveClass("last-header-cell")
  expect(headerWithText(subheaderRow, "Scheduled Meetings")).toHaveClass("last-header-cell")
  expect(headerWithText(subheaderRow, "Attendance Rate")).toHaveClass("last-header-cell")
  expect(headerWithText(subheaderRow, "Completed Classes")).not.toHaveClass("last-header-cell")
  expect(headerWithText(subheaderRow, "Graduated Students")).toHaveClass("last-header-cell")
  expect(headerWithText(subheaderRow, "Difference")).toHaveClass("last-header-cell")
  expect(headerWithText(topRow, "Enrollment Data")).not.toHaveClass("last-header-cell")
  expect(topCells[topCells.length - 1]).toHaveClass("last-header-cell")

  const bodyCells = kit.querySelector("tbody tr").querySelectorAll("td")
  const bodyGroupEnds = [...bodyCells].map((cell) => cell.classList.contains("last-cell"))
  expect(bodyGroupEnds).toEqual([false, false, true, true, false, true, true])
})

test("single header row does not mark every column as last-header-cell", () => {
  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        enableToggleExpansion="none"
        tableData={MOCK_DATA_NO_SUBROWS}
    />
  )

  const kit = screen.getByTestId(testId)
  const headers = kit.querySelectorAll("thead th")
  const groupEnds = [...headers].filter((cell) => cell.classList.contains("last-header-cell"))

  expect(headers.length).toBeGreaterThan(1)
  expect(headers[0]).not.toHaveClass("last-header-cell")
  expect(groupEnds).toHaveLength(1)
  expect(kit.querySelector("tbody td.last-cell")).not.toBeInTheDocument()
})

const selectableMultiHeaderData = MOCK_DATA_NO_SUBROWS.map((row, index) => ({
  ...row,
  id: String(index + 1),
}))

test("multi-column selectable headers keep one select-all checkbox on the lowest header row", () => {
  render(
    <AdvancedTable
        columnDefinitions={groupedColumnDefinitions}
        data={{ testid: testId }}
        enableToggleExpansion="none"
        selectableRows
        tableData={selectableMultiHeaderData}
    />
  )

  const kit = screen.getByTestId(testId)
  const headerRows = kit.querySelectorAll("thead tr")
  const checkboxHeaderCells = kit.querySelectorAll("thead th.checkbox-cell-header")
  const headerCheckboxes = kit.querySelectorAll("thead th.checkbox-cell-header input[type='checkbox']")

  expect(headerRows.length).toBeGreaterThan(1)
  expect(checkboxHeaderCells).toHaveLength(headerRows.length)
  expect(headerCheckboxes).toHaveLength(1)

  const lowestHeaderRow = headerRows[headerRows.length - 1]
  expect(lowestHeaderRow.querySelector("th.checkbox-cell-header input[type='checkbox']")).toBeInTheDocument()
  expect(headerRows[0].querySelector("th.checkbox-cell-header input[type='checkbox']")).not.toBeInTheDocument()
})

test("single-header selectable rows still render one select-all checkbox", () => {
  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        enableToggleExpansion="none"
        selectableRows
        tableData={selectableMultiHeaderData}
    />
  )

  const kit = screen.getByTestId(testId)
  const headerRows = kit.querySelectorAll("thead tr")
  const headerCheckboxes = kit.querySelectorAll("thead th.checkbox-cell-header input[type='checkbox']")

  expect(headerRows).toHaveLength(1)
  expect(headerCheckboxes).toHaveLength(1)
})

const visibilityColumnDefinitions = [
  {
    accessor: "year",
    label: "Year",
    cellAccessors: ["quarter", "month", "day"],
    id: "year",
  },
  {
    accessor: "newEnrollments",
    label: "New Enrollments",
    id: "newEnrollments",
  },
  {
    accessor: "scheduledMeetings",
    label: "Scheduled Meetings",
    id: "scheduledMeetings",
  },
  {
    accessor: "attendanceRate",
    label: "Attendance Rate",
    id: "attendanceRate",
  },
]

const groupedVisibilityColumnDefinitions = [
  {
    accessor: "year",
    label: "Year",
    cellAccessors: ["quarter", "month", "day"],
    id: "year",
  },
  {
    label: "Enrollment Data",
    id: "enrollmentData",
    columns: [
      {
        accessor: "newEnrollments",
        label: "New Enrollments",
        id: "newEnrollments",
      },
      {
        accessor: "scheduledMeetings",
        label: "Scheduled Meetings",
        id: "scheduledMeetings",
      },
    ],
  },
]

const openColumnVisibilityMenu = async () => {
  fireEvent.click(screen.getByLabelText("sliders-h icon"))
  await settleAsyncUpdates()
}

const headerTexts = (kit) =>
  [...kit.querySelectorAll("thead th")].map((cell) => cell.textContent || "")

const checkboxNamed = (name) =>
  screen.getByRole("checkbox", {
    name: (accessibleName) => {
      const normalized = accessibleName.replace(/\s+/g, " ").trim()
      return normalized === name || normalized.endsWith(` ${name}`)
    },
  })

const queryCheckboxNamed = (name) =>
  screen.queryByRole("checkbox", {
    name: (accessibleName) => {
      const normalized = accessibleName.replace(/\s+/g, " ").trim()
      return normalized === name || normalized.endsWith(` ${name}`)
    },
  })

test("column visibility select all is hidden unless showSelectAll is enabled", async () => {
  render(
    <AdvancedTable
        columnDefinitions={visibilityColumnDefinitions}
        columnVisibilityControl={{ default: true }}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  )

  await openColumnVisibilityMenu()

  expect(queryCheckboxNamed("Select All")).not.toBeInTheDocument()
  expect(queryCheckboxNamed("Deselect All")).not.toBeInTheDocument()
  expect(checkboxNamed("New Enrollments")).toBeInTheDocument()
})

test("column visibility select all toggles available columns and stays in sync", async () => {
  render(
    <AdvancedTable
        columnDefinitions={visibilityColumnDefinitions}
        columnVisibilityControl={{ showSelectAll: true }}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  )

  const kit = screen.getByTestId(testId)
  await openColumnVisibilityMenu()

  const deselectAll = checkboxNamed("Deselect All")
  expect(deselectAll).toBeChecked()
  expect(deselectAll).not.toBePartiallyChecked()
  expect(deselectAll).toHaveAttribute("type", "checkbox")
  expect(deselectAll).not.toBeDisabled()

  deselectAll.focus()
  expect(deselectAll).toHaveFocus()
  const spaceKey = new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    code: "Space",
    key: " ",
  })
  fireEvent(deselectAll, spaceKey)
  expect(spaceKey.defaultPrevented).toBe(false)
  fireEvent.click(deselectAll)

  expect(checkboxNamed("Select All")).not.toBeChecked()
  expect(headerTexts(kit).some((text) => text.includes("Year"))).toBe(true)
  expect(headerTexts(kit).some((text) => text.includes("New Enrollments"))).toBe(false)
  expect(headerTexts(kit).some((text) => text.includes("Scheduled Meetings"))).toBe(false)
  expect(headerTexts(kit).some((text) => text.includes("Attendance Rate"))).toBe(false)

  fireEvent.click(checkboxNamed("New Enrollments"))

  expect(checkboxNamed("Select All")).toBePartiallyChecked()
  expect(checkboxNamed("New Enrollments")).toBeChecked()
  expect(checkboxNamed("Scheduled Meetings")).not.toBeChecked()
  expect(headerTexts(kit).some((text) => text.includes("New Enrollments"))).toBe(true)
  expect(headerTexts(kit).some((text) => text.includes("Scheduled Meetings"))).toBe(false)

  fireEvent.click(checkboxNamed("Select All"))

  expect(checkboxNamed("Deselect All")).toBeChecked()
  expect(headerTexts(kit).some((text) => text.includes("New Enrollments"))).toBe(true)
  expect(headerTexts(kit).some((text) => text.includes("Scheduled Meetings"))).toBe(true)
  expect(headerTexts(kit).some((text) => text.includes("Attendance Rate"))).toBe(true)
  expect(headerTexts(kit).some((text) => text.includes("Year"))).toBe(true)
})

test("column visibility select all leaves excluded columns unchanged", async () => {
  const onChange = jest.fn()
  const onColumnVisibilityChange = jest.fn()

  const ControlledVisibility = () => {
    const [columnVisibility, setColumnVisibility] = useState({
      attendanceRate: false,
      scheduledMeetings: false,
    })

    return (
      <AdvancedTable
          columnDefinitions={visibilityColumnDefinitions}
          columnVisibilityControl={{
            includeIds: ["newEnrollments", "scheduledMeetings"],
            onChange: (updater) => {
              const nextVisibility = typeof updater === "function" ? updater(columnVisibility) : updater
              onChange(nextVisibility)
              setColumnVisibility(nextVisibility)
            },
            onColumnVisibilityChange,
            showSelectAll: true,
            value: columnVisibility,
          }}
          data={{ testid: testId }}
          tableData={MOCK_DATA}
      />
    )
  }

  render(<ControlledVisibility />)

  const kit = screen.getByTestId(testId)
  await openColumnVisibilityMenu()

  expect(checkboxNamed("Select All")).toBePartiallyChecked()
  expect(queryCheckboxNamed("Attendance Rate")).not.toBeInTheDocument()
  expect(headerTexts(kit).some((text) => text.includes("Attendance Rate"))).toBe(false)
  expect(headerTexts(kit).some((text) => text.includes("Year"))).toBe(true)
  expect(headerTexts(kit).some((text) => text.includes("Scheduled Meetings"))).toBe(false)

  fireEvent.click(checkboxNamed("Select All"))

  expect(checkboxNamed("Deselect All")).toBeChecked()
  expect(headerTexts(kit).some((text) => text.includes("New Enrollments"))).toBe(true)
  expect(headerTexts(kit).some((text) => text.includes("Scheduled Meetings"))).toBe(true)
  expect(headerTexts(kit).some((text) => text.includes("Attendance Rate"))).toBe(false)
  expect(headerTexts(kit).some((text) => text.includes("Year"))).toBe(true)
  expect(onChange).toHaveBeenCalledWith(expect.objectContaining({
    attendanceRate: false,
    newEnrollments: true,
    scheduledMeetings: true,
  }))
  expect(onColumnVisibilityChange).toHaveBeenCalledWith(expect.objectContaining({
    attendanceRate: false,
    newEnrollments: true,
    scheduledMeetings: true,
    year: true,
  }))

  fireEvent.click(checkboxNamed("Deselect All"))

  expect(headerTexts(kit).some((text) => text.includes("New Enrollments"))).toBe(false)
  expect(headerTexts(kit).some((text) => text.includes("Scheduled Meetings"))).toBe(false)
  expect(headerTexts(kit).some((text) => text.includes("Attendance Rate"))).toBe(false)
  expect(headerTexts(kit).some((text) => text.includes("Year"))).toBe(true)
})

test("column visibility select all stays in sync with grouped columns", async () => {
  const onColumnVisibilityChange = jest.fn()

  render(
    <AdvancedTable
        columnDefinitions={groupedVisibilityColumnDefinitions}
        columnVisibilityControl={{
          onColumnVisibilityChange,
          showSelectAll: true,
        }}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  )

  const kit = screen.getByTestId(testId)
  await openColumnVisibilityMenu()

  expect(checkboxNamed("Deselect All")).toBeChecked()
  expect(checkboxNamed("Enrollment Data")).toBeChecked()

  const headerRowCount = kit.querySelectorAll("thead tr").length
  fireEvent.click(checkboxNamed("Deselect All"))

  expect(onColumnVisibilityChange).toHaveBeenCalledWith(expect.objectContaining({
    enrollmentData: false,
    year: true,
  }))
  expect(kit.querySelectorAll("thead tr")).toHaveLength(headerRowCount)
  expect(checkboxNamed("Select All")).not.toBeChecked()
  expect(checkboxNamed("Enrollment Data")).not.toBeChecked()
  expect(checkboxNamed("New Enrollments")).not.toBeChecked()
  expect(headerTexts(kit).some((text) => text.includes("Enrollment Data"))).toBe(false)
  expect(headerTexts(kit).some((text) => text.includes("Year"))).toBe(true)

  fireEvent.click(checkboxNamed("New Enrollments"))

  expect(checkboxNamed("Select All")).toBePartiallyChecked()
  expect(checkboxNamed("Enrollment Data")).toBePartiallyChecked()
  expect(headerTexts(kit).some((text) => text.includes("New Enrollments"))).toBe(true)
  expect(headerTexts(kit).some((text) => text.includes("Scheduled Meetings"))).toBe(false)

  fireEvent.click(checkboxNamed("Select All"))

  expect(checkboxNamed("Deselect All")).toBeChecked()
  expect(checkboxNamed("Enrollment Data")).toBeChecked()
  expect(headerTexts(kit).some((text) => text.includes("New Enrollments"))).toBe(true)
  expect(headerTexts(kit).some((text) => text.includes("Scheduled Meetings"))).toBe(true)
})

test("deselect all keeps nested multi-header rows", async () => {
  const nestedColumnDefinitions = [
    {
      accessor: "year",
      label: "Year",
      id: "year",
    },
    {
      label: "Enrollment Data",
      id: "enrollmentData",
      columns: [
        {
          label: "Enrollment Stats",
          id: "enrollmentStats",
          columns: [
            {
              accessor: "newEnrollments",
              label: "New Enrollments",
              id: "newEnrollments",
            },
            {
              accessor: "scheduledMeetings",
              label: "Scheduled Meetings",
              id: "scheduledMeetings",
            },
          ],
        },
      ],
    },
    {
      label: "Performance Data",
      id: "performanceData",
      columns: [
        {
          label: "Attendance",
          id: "attendance",
          columns: [
            {
              accessor: "attendanceRate",
              label: "Attendance Rate",
              id: "attendanceRate",
            },
          ],
        },
      ],
    },
  ]

  render(
    <AdvancedTable
        columnDefinitions={nestedColumnDefinitions}
        columnVisibilityControl={{ showSelectAll: true }}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  )

  const kit = screen.getByTestId(testId)
  expect(kit.querySelectorAll("thead tr")).toHaveLength(3)

  await openColumnVisibilityMenu()
  fireEvent.click(checkboxNamed("Deselect All"))

  expect(kit.querySelectorAll("thead tr")).toHaveLength(3)
  const spacerCells = kit.querySelectorAll("thead tr.header-spacer-row[aria-hidden='true'] .header-spacer-cell")
  expect(spacerCells).toHaveLength(2)
  spacerCells.forEach((cell) => {
    expect(cell).not.toHaveClass("table-header-cells")
    expect(cell).not.toHaveClass("table-header-cells-custom")
  })
  expect(headerTexts(kit).some((text) => text.includes("Year"))).toBe(true)
  expect(headerTexts(kit).some((text) => text.includes("New Enrollments"))).toBe(false)
  expect(headerTexts(kit).some((text) => text.includes("Attendance Rate"))).toBe(false)
})

test("grouped headers render no spacer rows or placeholder text while columns are visible", () => {
  render(
    <AdvancedTable
        columnDefinitions={groupedVisibilityColumnDefinitions}
        columnVisibilityControl={{ default: true }}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  )

  const kit = screen.getByTestId(testId)
  expect(kit.querySelectorAll("thead tr")).toHaveLength(2)
  expect(kit.querySelector("thead tr.header-spacer-row")).not.toBeInTheDocument()
  expect(headerTexts(kit)[0]).toBe("")
})

test("select all sends the same callback shapes as single column toggles", async () => {
  const onChange = jest.fn()
  const onColumnVisibilityChange = jest.fn()

  const ControlledVisibility = () => {
    const [columnVisibility, setColumnVisibility] = useState({})

    return (
      <AdvancedTable
          columnDefinitions={groupedVisibilityColumnDefinitions}
          columnVisibilityControl={{
            onChange: (updater) => {
              onChange(updater)
              setColumnVisibility(updater)
            },
            onColumnVisibilityChange,
            showSelectAll: true,
            value: columnVisibility,
          }}
          data={{ testid: testId }}
          tableData={MOCK_DATA}
      />
    )
  }

  render(<ControlledVisibility />)

  const kit = screen.getByTestId(testId)
  await openColumnVisibilityMenu()

  fireEvent.click(checkboxNamed("New Enrollments"))
  fireEvent.click(checkboxNamed("Select All"))

  const [toggleUpdater, selectAllUpdater] = onChange.mock.calls.map(([updater]) => updater)
  expect(typeof toggleUpdater).toBe("function")
  expect(typeof selectAllUpdater).toBe("function")
  expect(selectAllUpdater({ newEnrollments: false })).toEqual({
    newEnrollments: true,
    scheduledMeetings: true,
  })

  const [toggleState, selectAllState] = onColumnVisibilityChange.mock.calls.map(([state]) => state)
  expect(Object.keys(selectAllState).sort()).toEqual(Object.keys(toggleState).sort())
  expect(selectAllState).toEqual({ enrollmentData: true, year: true })

  fireEvent.click(checkboxNamed("Deselect All"))

  expect(onColumnVisibilityChange).toHaveBeenLastCalledWith({ enrollmentData: false, year: true })
  expect(checkboxNamed("New Enrollments")).not.toBeChecked()
  expect(checkboxNamed("Scheduled Meetings")).not.toBeChecked()
  expect(headerTexts(kit).some((text) => text.includes("Enrollment Data"))).toBe(false)
})

test("hidden groups keep the existing header layout unless select all is enabled", () => {
  render(
    <AdvancedTable
        columnDefinitions={groupedVisibilityColumnDefinitions}
        columnVisibilityControl={{
          value: {
            newEnrollments: false,
            scheduledMeetings: false,
          },
        }}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
    />
  )

  const kit = screen.getByTestId(testId)
  expect(kit.querySelector("thead tr.header-spacer-row")).not.toBeInTheDocument()
  expect(kit.querySelectorAll("thead tr")).toHaveLength(1)
  expect(headerTexts(kit).some((text) => text.includes("Year"))).toBe(true)
  expect(headerTexts(kit).some((text) => text.includes("Enrollment Data"))).toBe(false)
})

test("select all is omitted when no listed column can be hidden", async () => {
  render(
    <AdvancedTable
        columnDefinitions={visibilityColumnDefinitions}
        columnVisibilityControl={{ showSelectAll: true }}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
        tableOptions={{ enableHiding: false }}
    />
  )

  const kit = screen.getByTestId(testId)
  await openColumnVisibilityMenu()

  expect(queryCheckboxNamed("Select All")).not.toBeInTheDocument()
  expect(queryCheckboxNamed("Deselect All")).not.toBeInTheDocument()
  expect(checkboxNamed("New Enrollments")).toBeChecked()

  fireEvent.click(checkboxNamed("New Enrollments"))

  expect(headerTexts(kit).some((text) => text.includes("New Enrollments"))).toBe(true)
  await openColumnVisibilityMenu()
  await openColumnVisibilityMenu()
  expect(checkboxNamed("New Enrollments")).toBeChecked()
})

test("virtualized spacer cells stay out of column header measurement", () => {
  render(
    <AdvancedTable
        columnDefinitions={groupedVisibilityColumnDefinitions}
        columnVisibilityControl={{
          showSelectAll: true,
          value: {
            newEnrollments: false,
            scheduledMeetings: false,
          },
        }}
        data={{ testid: testId }}
        tableData={MOCK_DATA}
        virtualizedRows
    />
  )

  const kit = screen.getByTestId(testId)
  const spacerCells = kit.querySelectorAll("thead .header-spacer-cell")
  const measuredCells = document.querySelectorAll(".table-header-cells, .table-header-cells-custom")

  expect(spacerCells.length).toBeGreaterThan(0)
  spacerCells.forEach((cell) => {
    expect(cell).not.toHaveClass("table-header-cells")
    expect(cell).not.toHaveClass("table-header-cells-custom")
  })
  expect(Array.from(measuredCells).some((cell) => cell.classList.contains("header-spacer-cell"))).toBe(false)
  expect(headerTexts(kit).some((text) => text.includes("Year"))).toBe(true)
})

test("grouped select all persisted from the onChange updater round-trips leaf visibility", async () => {
  const onChange = jest.fn()
  const onColumnVisibilityChange = jest.fn()

  const PersistedGroupedVisibility = () => {
    const [columnVisibility, setColumnVisibility] = useState({})

    return (
      <AdvancedTable
          columnDefinitions={groupedVisibilityColumnDefinitions}
          columnVisibilityControl={{
            onChange: (updater) => {
              setColumnVisibility((currentVisibility) => {
                const nextVisibility = typeof updater === "function" ? updater(currentVisibility) : updater
                onChange(nextVisibility)
                return nextVisibility
              })
            },
            onColumnVisibilityChange,
            showSelectAll: true,
            value: columnVisibility,
          }}
          data={{ testid: testId }}
          tableData={MOCK_DATA}
      />
    )
  }

  render(<PersistedGroupedVisibility />)

  const kit = screen.getByTestId(testId)
  await openColumnVisibilityMenu()
  fireEvent.click(checkboxNamed("Deselect All"))

  expect(onChange).toHaveBeenCalledWith(expect.objectContaining({
    newEnrollments: false,
    scheduledMeetings: false,
  }))
  expect(onColumnVisibilityChange).toHaveBeenCalledWith({ enrollmentData: false, year: true })
  expect(checkboxNamed("Select All")).not.toBeChecked()
  expect(checkboxNamed("Enrollment Data")).not.toBeChecked()
  expect(checkboxNamed("New Enrollments")).not.toBeChecked()
  expect(checkboxNamed("Scheduled Meetings")).not.toBeChecked()
  expect(headerTexts(kit).some((text) => text.includes("Enrollment Data"))).toBe(false)
  expect(headerTexts(kit).some((text) => text.includes("New Enrollments"))).toBe(false)
  expect(headerTexts(kit).some((text) => text.includes("Scheduled Meetings"))).toBe(false)
  expect(headerTexts(kit).some((text) => text.includes("Year"))).toBe(true)

  fireEvent.click(checkboxNamed("Select All"))

  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({
    newEnrollments: true,
    scheduledMeetings: true,
  }))
  expect(onColumnVisibilityChange).toHaveBeenLastCalledWith({ enrollmentData: true, year: true })
  expect(checkboxNamed("Deselect All")).toBeChecked()
  expect(checkboxNamed("Enrollment Data")).toBeChecked()
  expect(checkboxNamed("New Enrollments")).toBeChecked()
  expect(checkboxNamed("Scheduled Meetings")).toBeChecked()
  expect(headerTexts(kit).some((text) => text.includes("New Enrollments"))).toBe(true)
  expect(headerTexts(kit).some((text) => text.includes("Scheduled Meetings"))).toBe(true)
})

test("select all state persisted from onColumnVisibilityChange round-trips through value", async () => {
  const PersistedVisibility = () => {
    const [columnVisibility, setColumnVisibility] = useState({ attendanceRate: false })

    return (
      <AdvancedTable
          columnDefinitions={visibilityColumnDefinitions}
          columnVisibilityControl={{
            onChange: () => {},
            onColumnVisibilityChange: setColumnVisibility,
            showSelectAll: true,
            value: columnVisibility,
          }}
          data={{ testid: testId }}
          tableData={MOCK_DATA}
      />
    )
  }

  render(<PersistedVisibility />)

  const kit = screen.getByTestId(testId)
  await openColumnVisibilityMenu()

  fireEvent.click(checkboxNamed("Select All"))

  expect(checkboxNamed("Deselect All")).toBeChecked()
  expect(headerTexts(kit).some((text) => text.includes("Attendance Rate"))).toBe(true)

  fireEvent.click(checkboxNamed("Deselect All"))

  expect(checkboxNamed("Select All")).not.toBeChecked()
  expect(headerTexts(kit).some((text) => text.includes("New Enrollments"))).toBe(false)
  expect(headerTexts(kit).some((text) => text.includes("Attendance Rate"))).toBe(false)
  expect(headerTexts(kit).some((text) => text.includes("Year"))).toBe(true)
})

const MOCK_DATA_GROUP_SEPARATORS = [
  {
    year: "2021",
    newEnrollments: "20",
    scheduledMeetings: "10",
    children: [
      {
        year: "2021",
        quarter: "Q1",
        newEnrollments: "5",
        scheduledMeetings: "2",
        children: [
          {
            year: "2021",
            quarter: "Q1",
            month: "January",
            newEnrollments: "2",
            scheduledMeetings: "1",
          },
          {
            year: "2021",
            quarter: "Q1",
            month: "February",
            newEnrollments: "3",
            scheduledMeetings: "1",
          },
        ],
      },
      {
        year: "2021",
        quarter: "Q2",
        newEnrollments: "6",
        scheduledMeetings: "3",
        children: [
          {
            year: "2021",
            quarter: "Q2",
            month: "April",
            newEnrollments: "3",
            scheduledMeetings: "1",
          },
          {
            year: "2021",
            quarter: "Q2",
            month: "May",
            newEnrollments: "3",
            scheduledMeetings: "2",
          },
        ],
      },
    ],
  },
]

test("groupSeparators=false (default) does not add group-separator-row", () => {
  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        expandedControl={{ value: { "0": true, "0.0": true }, onChange: () => {} }}
        tableData={MOCK_DATA_GROUP_SEPARATORS}
    />
  )

  const kit = screen.getByTestId(testId)
  expect(kit.querySelector(".group-separator-row")).not.toBeInTheDocument()
})

test("groupSeparators marks last visible child of each nested group", () => {
  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        expandedControl={{ value: { "0": true, "0.0": true, "0.1": true }, onChange: () => {} }}
        groupSeparators
        tableData={MOCK_DATA_GROUP_SEPARATORS}
    />
  )

  const kit = screen.getByTestId(testId)
  const separatorRows = kit.querySelectorAll("tbody tr.group-separator-row")
  const separatorMonths = [...separatorRows].map((row) => row.textContent)

  expect(separatorRows.length).toBe(2)
  expect(separatorMonths.some((text) => text.includes("February"))).toBe(true)
  expect(separatorMonths.some((text) => text.includes("May"))).toBe(true)
  expect(kit.querySelector("tbody tr.group-separator-row")?.textContent).not.toContain("January")
  expect(
    [...kit.querySelectorAll("tbody tr")].find((row) => row.textContent.includes("2021") && !row.classList.contains("depth-sub-row-1") && !row.classList.contains("depth-sub-row-2"))
  ).not.toHaveClass("group-separator-row")
})

test("groupSeparators defers separator to last descendant when last sibling is expanded", () => {
  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        expandedControl={{ value: { "0": true, "0.0": true }, onChange: () => {} }}
        groupSeparators
        tableData={MOCK_DATA_GROUP_SEPARATORS}
    />
  )

  const kit = screen.getByTestId(testId)
  const q1Row = [...kit.querySelectorAll("tbody tr")].find((row) =>
    row.classList.contains("depth-sub-row-1") && row.textContent.includes("Q1")
  )
  const februaryRow = [...kit.querySelectorAll("tbody tr")].find((row) =>
    row.textContent.includes("February")
  )

  expect(q1Row).not.toHaveClass("group-separator-row")
  expect(februaryRow).toHaveClass("group-separator-row")
})

test("groupSeparators insets each closer to the outermost group it closes", () => {
  const data = [
    {
      year: "2022",
      newEnrollments: "1",
      scheduledMeetings: "1",
      children: [
        {
          year: "2022",
          quarter: "Q1",
          newEnrollments: "1",
          scheduledMeetings: "1",
          children: [
            {
              year: "2022",
              quarter: "Q1",
              month: "January",
              newEnrollments: "1",
              scheduledMeetings: "1",
              children: [
                { year: "2022", quarter: "Q1", month: "January", day: "15", newEnrollments: "1", scheduledMeetings: "1" },
                { year: "2022", quarter: "Q1", month: "January", day: "25", newEnrollments: "1", scheduledMeetings: "1" },
              ],
            },
            {
              year: "2022",
              quarter: "Q1",
              month: "May",
              newEnrollments: "1",
              scheduledMeetings: "1",
              children: [
                { year: "2022", quarter: "Q1", month: "May", day: "2", newEnrollments: "1", scheduledMeetings: "1" },
              ],
            },
          ],
        },
        {
          year: "2022",
          quarter: "Q2",
          newEnrollments: "1",
          scheduledMeetings: "1",
          children: [
            {
              year: "2022",
              quarter: "Q2",
              month: "June",
              newEnrollments: "1",
              scheduledMeetings: "1",
              children: [
                { year: "2022", quarter: "Q2", month: "June", day: "5", newEnrollments: "1", scheduledMeetings: "1" },
              ],
            },
          ],
        },
      ],
    },
  ]

  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        expandedControl={{
          value: { "0": true, "0.0": true, "0.0.0": true, "0.0.1": true, "0.1": true, "0.1.0": true },
          onChange: () => {},
        }}
        groupSeparators
        tableData={data}
    />
  )

  const kit = screen.getByTestId(testId)
  const dayRow = (day) => [...kit.querySelectorAll("tbody tr.depth-sub-row-3")].find((row) =>
    row.querySelector("td")?.textContent.trim() === day
  )

  // One stroke per row, inset to the outermost group it closes
  expect(dayRow("15")).not.toHaveClass("group-separator-row")
  // Closes January → January's trail
  expect(dayRow("25")).toHaveStyle({ "--group-separator-inset": "3.5em" })
  // Closes May + Q1 → Q1's trail
  expect(dayRow("2")).toHaveStyle({ "--group-separator-inset": "2.25em" })
  // Closes June + Q2 + 2022 → full-bleed
  expect(dayRow("5")).toHaveStyle({ "--group-separator-inset": "0em" })
})

test("groupSeparators insets Q1 closer to the Q1 label, not the year gutter", () => {
  const data = [
    {
      year: "2022",
      newEnrollments: "25",
      scheduledMeetings: "1",
      children: [
        {
          year: "2022",
          quarter: "Q1",
          newEnrollments: "12",
          scheduledMeetings: "1",
          children: [
            { year: "2022", quarter: "Q1", month: "January", newEnrollments: "7", scheduledMeetings: "1" },
            { year: "2022", quarter: "Q1", month: "May", newEnrollments: "5", scheduledMeetings: "1" },
          ],
        },
        {
          year: "2022",
          quarter: "Q2",
          newEnrollments: "13",
          scheduledMeetings: "1",
        },
      ],
    },
  ]

  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        expandedControl={{ value: { "0": true, "0.0": true }, onChange: () => {} }}
        groupSeparators
        tableData={data}
    />
  )

  const kit = screen.getByTestId(testId)
  const mayRow = [...kit.querySelectorAll("tbody tr")].find((row) =>
    row.classList.contains("group-separator-row") && row.textContent.includes("May")
  )
  const q2Row = [...kit.querySelectorAll("tbody tr")].find((row) =>
    row.classList.contains("group-separator-row") && row.textContent.includes("Q2")
  )
  // Q1 closer → deepest trail on May (depth 2) = 2.25em; year closer → 0 (full-bleed)
  expect(mayRow).toHaveStyle({ "--group-separator-inset": "2.25em" })
  expect(q2Row).toHaveStyle({ "--group-separator-inset": "0em" })
})

test("groupSeparators marks last siblings in pinned nested rows", async () => {
  const data = [
    {
      id: "y1",
      year: "2021",
      newEnrollments: "20",
      scheduledMeetings: "10",
      children: [
        {
          id: "q1",
          year: "2021",
          quarter: "Q1",
          newEnrollments: "5",
          scheduledMeetings: "2",
          children: [
            {
              id: "jan",
              year: "2021",
              quarter: "Q1",
              month: "January",
              newEnrollments: "2",
              scheduledMeetings: "1",
            },
            {
              id: "feb",
              year: "2021",
              quarter: "Q1",
              month: "February",
              newEnrollments: "3",
              scheduledMeetings: "1",
            },
          ],
        },
        {
          id: "q2",
          year: "2021",
          quarter: "Q2",
          newEnrollments: "6",
          scheduledMeetings: "3",
          children: [
            {
              id: "apr",
              year: "2021",
              quarter: "Q2",
              month: "April",
              newEnrollments: "3",
              scheduledMeetings: "1",
            },
            {
              id: "may",
              year: "2021",
              quarter: "Q2",
              month: "May",
              newEnrollments: "3",
              scheduledMeetings: "2",
            },
          ],
        },
      ],
    },
  ]

  const PinnedGroupSeparators = () => {
    const [pinned, setPinned] = useState({ top: ["y1"] })
    return (
      <AdvancedTable
          columnDefinitions={columnDefinitions}
          data={{ testid: testId }}
          expandedControl={{ value: { y1: true, q1: true, q2: true }, onChange: () => {} }}
          groupSeparators
          pinnedRows={{ value: pinned, onChange: setPinned }}
          tableData={data}
      />
    )
  }

  render(<PinnedGroupSeparators />)

  const kit = screen.getByTestId(testId)
  await waitFor(() => {
    const separatorRows = [...kit.querySelectorAll("tbody tr.pinned-row.group-separator-row")]
    const separatorText = separatorRows.map((row) => row.textContent)

    expect(separatorRows.length).toBe(2)
    expect(separatorText.some((text) => text.includes("February"))).toBe(true)
    expect(separatorText.some((text) => text.includes("May"))).toBe(true)
  })
})

test("groupSeparators keeps separator on expanded last sibling with empty children (inlineRowLoading)", () => {
  const data = [
    {
      year: "2021",
      newEnrollments: "10",
      scheduledMeetings: "1",
      children: [
        {
          year: "2021",
          quarter: "Q1",
          newEnrollments: "5",
          scheduledMeetings: "1",
          children: [],
        },
        {
          year: "2021",
          quarter: "Q2",
          newEnrollments: "5",
          scheduledMeetings: "1",
          children: [],
        },
      ],
    },
  ]

  render(
    <AdvancedTable
        columnDefinitions={columnDefinitions}
        data={{ testid: testId }}
        expandedControl={{ value: { "0": true, "0.1": true }, onChange: () => {} }}
        groupSeparators
        inlineRowLoading
        tableData={data}
    />
  )

  const kit = screen.getByTestId(testId)
  const q2Row = [...kit.querySelectorAll("tbody tr")].find((row) =>
    row.classList.contains("depth-sub-row-1") && row.textContent.includes("Q2")
  )

  expect(q2Row).toHaveClass("group-separator-row")
})

test("groupSeparators follows sorted visible sibling order", async () => {
  const data = [
    {
      year: "2021",
      newEnrollments: "10",
      scheduledMeetings: "1",
      children: [
        {
          year: "2021",
          quarter: "Q1",
          newEnrollments: "30",
          scheduledMeetings: "1",
        },
        {
          year: "2021",
          quarter: "Q2",
          newEnrollments: "10",
          scheduledMeetings: "1",
        },
      ],
    },
  ]

  const sortColumnDefinitions = [
    {
      accessor: "year",
      label: "Year",
      cellAccessors: ["quarter", "month", "day"],
    },
    {
      accessor: "newEnrollments",
      label: "New Enrollments",
      enableSort: true,
    },
    {
      accessor: "scheduledMeetings",
      label: "Scheduled Meetings",
    },
  ]

  render(
    <AdvancedTable
        columnDefinitions={sortColumnDefinitions}
        data={{ testid: testId }}
        expandedControl={{ value: { "0": true }, onChange: () => {} }}
        groupSeparators
        tableData={data}
    />
  )

  const kit = screen.getByTestId(testId)
  // Original data order: Q2 is last sibling → separator on Q2
  expect(
    [...kit.querySelectorAll("tbody tr.group-separator-row")].some((row) =>
      row.textContent.includes("Q2")
    )
  ).toBe(true)

  const sortButton = kit.querySelector(".header-sort-secondary-columns")
  expect(sortButton).toBeInTheDocument()
  // sortDescFirst: first click is desc (Q1=30, Q2=10) — Q2 still last.
  // Second click is asc (Q2=10, Q1=30) — separator should move to Q1.
  fireEvent.click(sortButton)
  fireEvent.click(sortButton)

  await waitFor(() => {
    const separatorRows = [...kit.querySelectorAll("tbody tr.group-separator-row")]
    expect(separatorRows.some((row) => row.textContent.includes("Q1"))).toBe(true)
    expect(separatorRows.some((row) => row.textContent.includes("Q2"))).toBe(false)
  })
})


test("groupSeparators insets follow the trail formula past 3 levels", () => {
  const rowsAt = (depths) => depths.map((depth, index) => ({ id: `${index}`, depth }))

  // Depth-5 leaf closing only its depth-4 parent → 5th trail (5 + 4 * 0.25)
  expect(buildGroupSeparatorInsets(rowsAt([0, 1, 2, 3, 4, 5, 4])).get("5")).toBe(6)
  // Depth-5 leaf closing up to the depth-1 group → 2nd trail
  expect(buildGroupSeparatorInsets(rowsAt([0, 1, 2, 3, 4, 5, 1])).get("5")).toBe(2.25)
  // Depth-5 leaf closing the year → full-bleed
  expect(buildGroupSeparatorInsets(rowsAt([0, 1, 2, 3, 4, 5, 0])).get("5")).toBe(0)
})
