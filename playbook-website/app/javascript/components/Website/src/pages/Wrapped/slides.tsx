import React, { useState } from "react"
import {
  Body,
  Button,
  Caption,
  Card,
  Collapsible,
  DistributionBar,
  Flex,
  Icon,
  Pill,
  ProgressSimple,
  StarRating,
  TimeStacked,
  Title,
  Toggle,
  Typeahead,
  colors,
} from "playbook-ui"
import { PbBarGraph } from "playbook-ui/charts"

import { Confetti, useCountUp } from "./motion"
import {
  AWARDS,
  BUG_COUNT,
  COMMITS_BY_MONTH,
  HEADLINES,
  LINES,
  METHODOLOGY,
  MOST_CHANGED_KITS,
  NITRO,
  RECAP,
  RELEASES_BY_MONTH,
  SUPPORTING_CAST,
} from "./wrappedData"
import type { Award, RankedKit } from "./wrappedData"

type SlideProps = { goTo: (index: number) => void }

export type Slide = {
  Content: (props: SlideProps) => React.ReactElement,
  dark: boolean,
  name: string,
  theme: "royal" | "night" | "sun" | "red" | "teal",
}

const formatNumber = (value: number) => value.toLocaleString("en-US")

const BigNumber = ({ value }: { value: number }) => {
  const count = useCountUp(Math.abs(value))

  return (
    <div
        aria-label={formatNumber(value)}
        className="wrapped-number"
        role="img"
    >
      {`${value < 0 ? "−" : ""}${formatNumber(count)}`}
    </div>
  )
}

type StoryProps = {
  children?: React.ReactNode,
  dark?: boolean,
  number?: number,
  text?: string,
  title: string,
}

const Story = ({ children, dark = false, number, text, title }: StoryProps) => (
  <div className="wrapped-story">
    {number !== undefined && <BigNumber value={number} />}
    <Title
        bold
        className="wrapped-heading"
        dark={dark}
        marginBottom="sm"
        tag="h1"
        text={title}
    />
    {text && (
      <Body
          className="wrapped-text"
          dark={dark}
          text={text}
      />
    )}
    {children}
  </div>
)

const RankedBars = ({ kits }: { kits: RankedKit[] }) => (
  <>
    {kits.map(({ count, kit }) => (
      <div
          className="wrapped-bar"
          key={kit}
      >
        <Flex justify="between">
          <Title
              size={4}
              tag="div"
              text={kit}
          />
          <Title
              size={4}
              tag="div"
              text={formatNumber(count)}
          />
        </Flex>
        <ProgressSimple
            max={kits[0].count}
            value={count}
        />
      </div>
    ))}
  </>
)

const Cover = ({ goTo }: SlideProps) => (
  <>
    <Story
        dark
        text="A year of releases, bug fixes and an unreasonable amount of Flex."
        title="Playbook Wrapped 2026"
    >
      <Button
          className="wrapped-cta"
          marginTop="md"
          onClick={() => goTo(1)}
          text="Start the show"
      />
    </Story>
    <div
        aria-hidden="true"
        className="wrapped-fan"
    >
      <Card padding="md">
        <Title
            size={4}
            tag="div"
            text="Toggle"
        />
        <Toggle checked />
      </Card>
      <Card padding="md">
        <Title
            size={4}
            tag="div"
            text="Star Rating"
        />
        <StarRating
            rating={5}
            size="md"
        />
      </Card>
      <Card padding="md">
        <Title
            size={4}
            tag="div"
            text="Playbook"
        />
        <div className="wrapped-number">{"26"}</div>
      </Card>
    </div>
  </>
)

const Releases = () => (
  <>
    <Story
        dark
        number={22}
        text="That's about one every 16 days, with 102 release candidates warming up backstage. Three were major label debuts: 16.0, 17.0 and 18.0."
        title="stable releases. We shipped. A lot."
    />
    <div className="wrapped-months">
      {RELEASES_BY_MONTH.map(({ month, versions }) => (
        <Card
            key={month}
            padding="sm"
        >
          <Caption
              marginBottom="xs"
              text={month}
          />
          <Flex
              gap="xxs"
              wrap
          >
            {versions.map((version) => (
              <Pill
                  key={version}
                  text={version}
                  variant={version.endsWith(".0") ? "warning" : "primary"}
              />
            ))}
          </Flex>
        </Card>
      ))}
    </div>
  </>
)

const HeadlineQuiz = () => {
  const [round, setRound] = useState(0)
  const [guess, setGuess] = useState<string | null>(null)
  const [score, setScore] = useState(0)

  const { answer, options, reveal, title } = HEADLINES[round]
  const isLastRound = round === HEADLINES.length - 1

  const handleGuess = (option: string) => {
    if (guess) return
    setGuess(option)
    if (option === answer) setScore(score + 1)
  }

  const handleNext = () => {
    setGuess(null)
    setRound(isLastRound ? 0 : round + 1)
    if (isLastRound) setScore(0)
  }

  const optionVariant = (option: string) => {
    if (guess && option === answer) return "primary"
    if (guess === option) return "danger"
    return "secondary"
  }

  return (
    <>
      <Story
          dark
          text="These are real changelog headlines. Can you remember what actually shipped?"
          title="Our release titles went a little feral"
      />
      <Card padding="md">
        <Title
            marginBottom="md"
            size={2}
            tag="h2"
            text={title}
        />
        {options.map((option) => (
          <Button
              fullWidth
              key={option}
              marginBottom="xs"
              onClick={() => handleGuess(option)}
              text={option}
              variant={optionVariant(option)}
          />
        ))}
        {guess === answer && <Confetti />}
        <div
            aria-live="polite"
            className="wrapped-reveal"
        >
          {guess && (
            <>
              <Body marginY="sm">
                {`${guess === answer ? "Correct." : "Not quite."} ${reveal}`}
                {isLastRound && ` You got ${score} of ${HEADLINES.length}.`}
              </Body>
              <Button
                  onClick={handleNext}
                  text={isLastRound ? "Play again" : "Next headline"}
              />
            </>
          )}
        </div>
      </Card>
    </>
  )
}

const ALL_BUGS = Array.from({ length: BUG_COUNT }, (_, index) => index)

const Bugs = () => {
  const [squashed, setSquashed] = useState<number[]>([])
  const bugsLeft = BUG_COUNT - squashed.length

  const squash = (bug: number) => {
    setSquashed((bugs) => (bugs.includes(bug) ? bugs : [...bugs, bug]))
  }

  return (
    <>
      <Story
          dark
          number={bugsLeft}
          text={`The changelog lists ${BUG_COUNT} bug fixes this year. Here they all are. Tap to squash.`}
          title="Bugs out, thugs out"
      >
        <Button
            className="wrapped-cta"
            marginTop="md"
            onClick={() => setSquashed(bugsLeft ? ALL_BUGS : [])}
            text={bugsLeft ? "Squash them all" : "Bring them back"}
        />
      </Story>
      <div className="wrapped-bugs">
        {ALL_BUGS.map((bug) => (
          <button
              aria-label={`Squash bug ${bug + 1}`}
              className={squashed.includes(bug) ? "squashed" : undefined}
              key={bug}
              onClick={() => squash(bug)}
              style={{ "--crawl-delay": `${(bug * 97) % 1000}ms` } as React.CSSProperties}
              tabIndex={-1}
              type="button"
          >
            <Icon
                icon="bug"
                size="2x"
            />
          </button>
        ))}
      </div>
    </>
  )
}

const busiestMonth = Math.max(...COMMITS_BY_MONTH)
const commitChartOptions = {
  chart: { height: 340 },
  legend: { enabled: false },
  plotOptions: { series: { dataLabels: { enabled: true } } },
  series: [{
    data: COMMITS_BY_MONTH.map((commits) => ({
      color: commits === busiestMonth ? colors.data_1 : colors.data_6,
      y: commits,
    })),
    name: "Commits",
  }],
  title: { text: "Commits by month" },
  xAxis: { categories: RELEASES_BY_MONTH.map(({ month }) => month) },
  yAxis: { title: { text: undefined }, visible: false },
}

const Habits = () => (
  <>
    <Story
        text="94 of the year's 655 commits landed in October. December isn't over yet."
        title="October was our loudest month"
    >
      <Flex
          gap="lg"
          marginTop="md"
          wrap
      >
        <div>
          <Title
              size={2}
              tag="div"
              text="Tuesday"
          />
          <Body text="top day, 153 commits" />
        </div>
        <div>
          <Title
              size={2}
              tag="div"
              text="4pm"
          />
          <Body text="top hour, 95 commits" />
        </div>
      </Flex>
    </Story>
    <Card padding="sm">
      <PbBarGraph options={commitChartOptions} />
    </Card>
  </>
)

const Lines = () => (
  <>
    <Story
        dark
        number={LINES.added - LINES.deleted}
        text="We deleted more than we wrote. One Yarn upgrade did 157,772 of those deletions by itself, so let's all agree to be proud and ask no questions."
        title="lines of code. Less is more."
    />
    <Card padding="md">
      <RankedBars
          kits={[
            { count: LINES.deleted, kit: "Deleted" },
            { count: LINES.added, kit: "Added" },
          ]}
      />
    </Card>
  </>
)

const MostChanged = () => (
  <>
    <Story
        text="These five kits got the most commits in 2026. Dropdown led with 56, more than one a week."
        title="We could not stop touching Dropdown"
    />
    <Card
        className="wrapped-unroll"
        padding="md"
    >
      <RankedBars kits={MOST_CHANGED_KITS} />
    </Card>
  </>
)

const TypeaheadFarewell = () => (
  <>
    <Story
        dark
        text="It made the top five, then got marked as deprecated on December 8. The farewell tour could take a while."
        title="Plot twist: Typeahead is retiring"
    />
    <Card padding="md">
      <Typeahead
          label="One last search"
          options={["Thank you", "Goodbye", "Use Dropdown"].map((label) => ({ label, value: label }))}
          placeholder="Say something nice"
      />
      <BigNumber value={NITRO.typeaheadFiles} />
      <Title
          size={3}
          tag="div"
          text="Nitro files still use it"
      />
    </Card>
  </>
)

const { rails, react } = NITRO.placements

const NitroTour = () => (
  <>
    <Story
        dark
        number={rails + react}
        text={`Playbook kits and their sub-parts show up across ${formatNumber(NITRO.files)} Nitro files, split almost evenly between Rails and React.`}
        title="kit placements in Nitro. That's a world tour."
    />
    <Card padding="md">
      <Flex
          justify="between"
          marginBottom="sm"
      >
        {[["Rails", rails], ["React", react]].map(([platform, count]) => (
          <div key={platform}>
            <Caption text={String(platform)} />
            <Title
                size={1}
                tag="div"
                text={formatNumber(Number(count))}
            />
          </div>
        ))}
      </Flex>
      <DistributionBar
          colors={["data_2", "data_1"]}
          widths={[rails, react]}
      />
    </Card>
  </>
)

const DeepCut = () => (
  <>
    <Story
        dark
        text="Time Stacked appears exactly once in all of Nitro. If that was you, you're a true fan."
        title="And one very deep cut"
    />
    <Card
        className="wrapped-spotlight"
        padding="xl"
    >
      <div className="wrapped-deep-cut">
        <TimeStacked
            align="center"
            time={new Date("2026-12-22T16:15:00-05:00")}
            timeZone="America/New_York"
        />
      </div>
    </Card>
  </>
)

const NumberOne = () => (
  <>
    <div>
      <div className="wrapped-number wrapped-flexing">{"Flex"}</div>
      <Story
          text="It's Nitro's most used kit, and nothing else is close."
          title="58% of Nitro's Playbook files couldn't stop flexing"
      />
    </div>
    <Card padding="md">
      <Caption
          marginBottom="sm"
          text="Nitro files using each kit"
      />
      <RankedBars kits={NITRO.topKits} />
    </Card>
  </>
)

type AwardCardProps = Award & { isRevealed: boolean, onFlip: () => void }

const AwardCard = ({ award, isRevealed, name, onFlip, reason }: AwardCardProps) => (
  <button
      aria-label={isRevealed ? `${award}: ${name}. ${reason}` : `Reveal the winner of ${award}`}
      className={`wrapped-award ${isRevealed ? "wrapped-award--revealed" : ""}`}
      onClick={onFlip}
      type="button"
  >
    <div className="wrapped-award-faces">
      <Card
          className="wrapped-award-front"
          padding="sm"
      >
        <Icon
            icon="trophy"
            size="2x"
        />
        <Title
            className="wrapped-award-title"
            dark
            size={4}
            tag="div"
            text={award}
        />
      </Card>
      <Card
          className="wrapped-award-back"
          padding="xs"
      >
        <Caption
            marginBottom="xs"
            size="xs"
            text={award}
        />
        <Title
            bold
            className="wrapped-award-name"
            color="link"
            tag="div"
            text={name}
        />
        <Body
            marginTop="xs"
            text={reason}
        />
      </Card>
    </div>
  </button>
)

const ALL_WINNERS = AWARDS.map(({ name }) => name)

const Awards = () => {
  const [revealed, setRevealed] = useState<string[]>([])
  const allRevealed = revealed.length === ALL_WINNERS.length

  const flip = (name: string) => {
    setRevealed((names) => (
      names.includes(name) ? names.filter((other) => other !== name) : [...names, name]
    ))
  }

  return (
    <div className="wrapped-full">
      {allRevealed && <Confetti />}
      <Flex
          align="end"
          gap="sm"
          justify="between"
          wrap
      >
        <Story
            dark
            text="623 merged pull requests and 31 people. Tap a card to meet the winner."
            title="The awards show"
        />
        <Button
            className="wrapped-cta"
            onClick={() => setRevealed(allRevealed ? [] : ALL_WINNERS)}
            text={allRevealed ? "Hide the winners" : "Reveal everyone"}
        />
      </Flex>
      <div className="wrapped-awards">
        {AWARDS.map((award) => (
          <AwardCard
              {...award}
              isRevealed={revealed.includes(award.name)}
              key={award.name}
              onFlip={() => flip(award.name)}
          />
        ))}
        <Card
            className="wrapped-cast"
            padding="sm"
        >
          <Title
              size={4}
              tag="h2"
              text="Best Supporting Cast"
          />
          <Body text={SUPPORTING_CAST} />
        </Card>
      </div>
    </div>
  )
}

const Finale = ({ goTo }: SlideProps) => (
  <>
    <Confetti />
    <Story
        dark
        text="Yarn 4, ESLint 10 and Vite 8, all in one release. We spent the year making the foundations look good, and it shows."
        title="Our 2026 design system aura: Dependency Glow-Up"
    >
      <Button
          className="wrapped-cta"
          marginY="md"
          onClick={() => goTo(0)}
          text="Play it again"
      />
      <Collapsible
          iconColor="lighter"
          padding="none"
      >
        <Collapsible.Main padding="none">
          <Body
              dark
              text="How this was counted"
          />
        </Collapsible.Main>
        <Collapsible.Content padding="none">
          {METHODOLOGY.map((note) => (
            <Body
                color="light"
                dark
                key={note}
                marginTop="xs"
                text={note}
            />
          ))}
        </Collapsible.Content>
      </Collapsible>
    </Story>
    <Card padding="md">
      <Title
          marginBottom="md"
          size={3}
          tag="h2"
          text="Playbook 2026"
      />
      <div className="wrapped-recap">
        {RECAP.map(({ label, value }) => (
          <div key={label}>
            <Caption text={label} />
            <Title
                size={2}
                tag="div"
                text={value}
            />
          </div>
        ))}
      </div>
    </Card>
  </>
)

export const SLIDES: Slide[] = [
  { Content: Cover, dark: true, name: "Cover", theme: "royal" },
  { Content: Releases, dark: true, name: "Releases", theme: "royal" },
  { Content: HeadlineQuiz, dark: true, name: "Headline quiz", theme: "night" },
  { Content: Bugs, dark: true, name: "Bug fixes", theme: "red" },
  { Content: Habits, dark: false, name: "Commit habits", theme: "sun" },
  { Content: Lines, dark: true, name: "Lines of code", theme: "night" },
  { Content: MostChanged, dark: false, name: "Most changed kits", theme: "teal" },
  { Content: TypeaheadFarewell, dark: true, name: "Typeahead", theme: "red" },
  { Content: NitroTour, dark: true, name: "Nitro usage", theme: "royal" },
  { Content: DeepCut, dark: true, name: "Deep cut", theme: "night" },
  { Content: NumberOne, dark: false, name: "Most used kit", theme: "sun" },
  { Content: Awards, dark: true, name: "Awards", theme: "royal" },
  { Content: Finale, dark: true, name: "Finale", theme: "night" },
]
