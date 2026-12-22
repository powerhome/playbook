// A snapshot of 2026 taken on December 22 from git history, GitHub and the changelog.

export type RankedKit = { count: number, kit: string }
export type Award = { award: string, name: string, reason: string }
export type Headline = { answer: string, options: string[], reveal: string, title: string }

export const RELEASES_BY_MONTH: { month: string, versions: string[] }[] = [
  { month: "Jan", versions: ["16.0", "16.1"] },
  { month: "Feb", versions: ["16.2", "16.3"] },
  { month: "Mar", versions: ["16.4"] },
  { month: "Apr", versions: ["16.5", "16.6"] },
  { month: "May", versions: ["16.7", "16.8"] },
  { month: "Jun", versions: ["16.9", "16.10"] },
  { month: "Jul", versions: ["16.11", "16.12"] },
  { month: "Aug", versions: ["17.0", "17.1"] },
  { month: "Sep", versions: ["18.0"] },
  { month: "Oct", versions: ["18.1", "18.2"] },
  { month: "Nov", versions: ["18.3", "18.4"] },
  { month: "Dec", versions: ["18.5", "18.6"] },
]

export const COMMITS_BY_MONTH = [41, 55, 36, 43, 37, 39, 53, 56, 49, 94, 81, 71]

export const BUG_COUNT = 83

export const LINES = { added: 261608, deleted: 276285 }

export const MOST_CHANGED_KITS: RankedKit[] = [
  { count: 56, kit: "Dropdown" },
  { count: 45, kit: "Advanced Table" },
  { count: 44, kit: "Date Picker" },
  { count: 31, kit: "Rich Text Editor" },
  { count: 30, kit: "Typeahead" },
]

export const NITRO = {
  files: 7921,
  placements: { rails: 36059, react: 37704 },
  topKits: [
    { count: 4596, kit: "Flex" },
    { count: 2911, kit: "Title" },
    { count: 2807, kit: "Body" },
    { count: 2619, kit: "Button" },
    { count: 2289, kit: "Caption" },
    { count: 2191, kit: "Card" },
  ] as RankedKit[],
  typeaheadFiles: 366,
}

export const HEADLINES: Headline[] = [
  {
    answer: "The Rails Rich Text Editor moved to TipTap",
    options: [
      "Internet Explorer support was dropped",
      "The Rails Rich Text Editor moved to TipTap",
      "jQuery was deleted",
    ],
    reveal: "16.8.0, May 18. The changelog called it \"significantly less cursed.\"",
    title: "We Removed Some Ancient Curses",
  },
  {
    answer: "Mobile pagination and a better Phone Number Input",
    options: [
      "Mobile pagination and a better Phone Number Input",
      "A click-to-call kit",
      "A new set of phone icons",
    ],
    reveal: "16.7.0, May 1. We admitted to overcommitting to phones.",
    title: "What If Phones, But Too Much?",
  },
  {
    answer: "Accessible color tokens for form and type kits",
    options: [
      "Dark mode for charts",
      "A heavier default font",
      "Accessible color tokens for form and type kits",
    ],
    reveal: "16.3.0, February 25. The good kind of contrast.",
    title: "Big Contrast Energy",
  },
]

export const AWARDS: Award[] = [
  // The Playbook team
  { award: "Table Whisperer", name: "Elisa Shapiro", reason: "16 commits touching Advanced Table." },
  { award: "Curse Breaker", name: "Gary Kang", reason: "Moved the Rails Rich Text Editor to TipTap, lifting some ancient curses." },
  { award: "Dropdown Devotee", name: "Nick Amantia", reason: "11 of 52 commits went to Dropdown." },
  { award: "Heart of the Team", name: "Jennifer Russo", reason: "Makes sure the people are doing as well as the board." },
  { award: "The Eye", name: "Edward Saleeby", reason: "Made the design decisions behind everything you see." },
  { award: "The Final Boss", name: "Aaron George", reason: "Nothing ships without getting past Aaron." },
  { award: "The Great Declutterer", name: "Nida Ghuman", reason: "Deleted 252,158 lines. Yarn may have helped." },
  // Everyone else who contributed
  { award: "Head Count", name: "Mike Clancy", reason: "Got Multiple Users to count its users correctly." },
  { award: "Label Maker", name: "Kyle Housel", reason: "Accessible labels for Textarea, Rich Text Editor and Date Picker." },
  { award: "Smooth Operator", name: "Colton Gerke", reason: "Upgraded the PXC operator. Three times." },
  { award: "Five-Star Access", name: "Emily Kanarek", reason: "Made Star Rating labels accessible." },
  { award: "Required Reading", name: "Nihar Patel", reason: "Required indicators for Passphrase and Phone Number Input." },
  { award: "Traffic Controller", name: "Rafael Oliveira", reason: "Brought Traefik ingress to staging and production." },
  { award: "Most Selective", name: "Shantel Gray", reason: "Improved Select, Selectable Card and Selectable Icon. Sensing a theme." },
  { award: "Checks All the Boxes", name: "Jen Kelly", reason: "Required indicators for Checkbox and Typeahead." },
  { award: "Most Persistent", name: "Dependabot", reason: "41 commits, and it will be back next week." },
]

export const SUPPORTING_CAST = "Débora Fernandes, Terry Finn, Aaron Kuehler, Andrew Kloecker, Ben Klang, Ben Langfeld, Carlos Palhares, Diego Morales, Garett Arrowood, Greg Blake, Ryan Rodriguez, Stephen Marshall, Thomas Jung, Victor Hugo de Oliveira, Vinicius Gama and Zach"

export const RECAP = [
  { label: "Stable releases", value: "22" },
  { label: "Bug fixes", value: "83" },
  { label: "Merged PRs", value: "623" },
  { label: "People", value: "31" },
  { label: "Most worked on", value: "Dropdown" },
  { label: "Most used in Nitro", value: "Flex" },
]

export const METHODOLOGY = [
  "Playbook numbers cover January 1 to December 22, 2026, on the master branch.",
  "Bug fixes are changelog entries only, so the real number is probably higher.",
  "Line counts include generated files and lockfiles.",
  "Nitro numbers are a December 22 snapshot of its code, leaving out tests. They count code, not page views, and miss Rails fields made through form builders.",
]
