import type { PropValue } from "./kitProps"

export type PropsTabId = "kit" | "global" | "globalEvent"

type PropEntry = {
  platforms?: string[]
}

export type SubcomponentEntry = {
  aliases?: string[]
  count?: "one" | "many"
  props?: Record<string, PropValue>
  globalProps?: boolean
  globalEventProps?: boolean
}

type KitSchema = {
  name?: string
  globalEventProps?: boolean
  subcomponents?: Record<string, SubcomponentEntry>
}

/**
 * Components of a kit that opt into Global Event Props: the kit itself and/or its subcomponents.
 */
export const globalEventPropsComponents = (
  schema: KitSchema | null | undefined
): string[] => [
  ...(schema?.globalEventProps && schema.name ? [schema.name] : []),
  ...Object.entries(schema?.subcomponents ?? {})
    .filter(([, sub]) => sub.globalEventProps)
    .map(([name]) => name),
]

/**
 * Global Event Props are React-only and opt-in per component via kit.schema.json.
 * The tab shows when the kit or any of its subcomponents opts in.
 */
export const shouldShowGlobalEventPropsTab = (
  schema: KitSchema | null | undefined,
  platform: string
): boolean =>
  platform === "react" &&
  Boolean(
    schema?.globalEventProps ||
      Object.values(schema?.subcomponents ?? {}).some((sub) => sub.globalEventProps)
  )

/**
 * Subcomponents shown on the Props tab (React only, since they are React-only metadata).
 * One-per-parent subcomponents come first; otherwise schema order is kept.
 */
export const subcomponentsForPropsTab = (
  schema: KitSchema | null | undefined,
  platform: string
): Array<[string, SubcomponentEntry]> => {
  if (platform !== "react") return []
  const repeats = (sub: SubcomponentEntry) => (sub.count === "many" ? 1 : 0)
  return Object.entries(schema?.subcomponents ?? {}).sort(
    ([, a], [, b]) => repeats(a) - repeats(b)
  )
}

/** `card-header` for `Card.Header`, `list-item` for `ListItem`. */
export const subcomponentAnchorId = (name: string): string =>
  `subcomponent-${name
    .replace(/\./g, "-")
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase()}`

export const filterKitPropsForPropsTab = <T extends PropEntry>(
  props: Record<string, T>,
  globalPropNames: string[],
  globalEventPropNames: string[],
  platform: string,
  optedIntoGlobalEventProps = false
): Record<string, T> => {
  const kitProps: Record<string, T> = {}

  for (const propName in props) {
    const prop = props[propName]
    const isGlobalProp = globalPropNames.includes(propName)
    const isGlobalEventProp =
      optedIntoGlobalEventProps && globalEventPropNames.includes(propName)
    const platforms = prop.platforms || []
    const isForPlatform =
      platforms.length === 0 || platforms.includes(platform)

    if (!isGlobalProp && !isGlobalEventProp && isForPlatform) {
      kitProps[propName] = prop
    }
  }

  return kitProps
}
