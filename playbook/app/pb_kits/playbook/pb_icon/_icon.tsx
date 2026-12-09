import React, { ReactSVGElement } from 'react'
import classnames from 'classnames'
import { buildAriaProps, buildDataProps, buildHtmlProps } from '../utilities/props'
import type { BorderPropValue } from '../utilities/globalProps'
import { GlobalProps, globalProps } from '../utilities/globalProps'
import { GlobalEventProps, globalEventProps } from '../utilities/globalEventProps'
import { isValidEmoji } from '../utilities/validEmojiChecker'

export type IconSizes = "lg"
| "xs"
| "sm"
| "1x"
| "2x"
| "3x"
| "4x"
| "5x"
| "6x"
| "7x"
| "8x"
| "9x"
| "10x"
| ""

type IconOwnProps = {
  aria?: { [key: string]: string | boolean }
  /** `true` = Font Awesome `fa-border`. Strings = global border utility classes. */
  border?: boolean | BorderPropValue,
  className?: string,
  color?: string,
  customIcon?: {[key: string] :SVGElement},
  data?: {[key: string]: string},
  fixedWidth?: boolean,
  flip?: "horizontal" | "vertical" | "both" | "none",
  icon?: string | ReactSVGElement,
  htmlOptions?: {[key: string]: string | number | boolean | (() => void)} | any,
  id?: string,
  inverse?: boolean,
  listItem?: boolean,
  pull?: "left" | "right" | "none",
  pulse?: boolean,
  rotation?: 90 | 180 | 270,
  size?: IconSizes,
  fontStyle?: 'far' | 'fas' | 'fab' | 'fak',
  spin?: boolean,
  tabIndex?: number,
}

type IconProps = IconOwnProps & Omit<GlobalProps, 'border'> & GlobalEventProps

const flipMap = {
  fa: {
    horizontal: 'fa-flip-horizontal',
    vertical: 'fa-flip-vertical',
    both: 'fa-flip-horizontal fa-flip-vertical',
    none: ''
  },
  svg: {
    horizontal: 'flip_horizontal',
    vertical: 'flip_vertical',
    both: 'flip_horizontal flip_vertical',
    none: ''
  }
}
const pulseMap = {
  fa: 'fa-pulse',
  svg: 'pulse'
}
const spinMap = {
  fa: 'fa-spin',
  svg: 'spin'
}
const rotateMap = {
  fa: {
    90: 'fa-rotate-90',
    180: 'fa-rotate-180',
    270: 'fa-rotate-270'
  },
  svg: {
    90: 'rotate_90',
    180: 'rotate_180',
    270: 'rotate_270'
  }
}

const sizeMap = {
  fa: {
    "lg": "fa-lg",
    "xs": "fa-xs",
    "sm": "fa-sm",
    "1x": "fa-1x",
    "2x": "fa-2x",
    "3x": "fa-3x",
    "4x": "fa-4x",
    "5x": "fa-5x",
    "6x": "fa-6x",
    "7x": "fa-7x",
    "8x": "fa-8x",
    "9x": "fa-9x",
    "10x": "fa-10x",
    "": ""
  },
  svg: {
    "lg": "svg_lg",
    "xs": "svg_xs",
    "sm": "svg_sm",
    "1x": "svg_1x",
    "2x": "svg_2x",
    "3x": "svg_3x",
    "4x": "svg_4x",
    "5x": "svg_5x",
    "6x": "svg_6x",
    "7x": "svg_7x",
    "8x": "svg_8x",
    "9x": "svg_9x",
    "10x": "svg_10x",
    "": ""
  }

}

declare global {
  // eslint-disable-next-line no-var
  var PB_ICONS: {[key: string]: React.FunctionComponent<any>}
}

const Icon = (props: IconProps) => {
  const {
    aria = {},
    border: borderProp = false,
    className,
    color,
    customIcon,
    data = {},
    fixedWidth = true,
    flip = "none",
    htmlOptions = {},
    icon = "",
    id,
    inverse = false,
    listItem = false,
    pull,
    pulse = false,
    rotation,
    size,
    fontStyle = 'far',
    spin = false,
    tabIndex,
  } = props

  const faBorder = borderProp === true
  const globalPropsForCss = (
    typeof borderProp === 'boolean'
      ? { ...props, border: undefined }
      : props
  ) as GlobalProps

  // Only genuine React elements may be cloned: cloneElement would turn any plain
  // object with `type` and `props` (e.g. from JSON.parse) into a renderable element.
  let iconElement: ReactSVGElement | null = React.isValidElement(icon) ? icon : null
  const customIconElement: React.ReactElement | null = React.isValidElement(customIcon) ? customIcon : null

  if (!iconElement && !customIconElement && typeof icon !== "string") return null

  const faClasses: Record<string, unknown> = {
    'fa-border': faBorder,
    'fa-fw': fixedWidth,
    'fa-inverse': inverse,
    'fa-li': listItem,
    'fa-pulse': pulse,
    'fa-spin': spin,
    [`fa-${size}`]: size,
    [`fa-pull-${pull}`]: pull,
    [`fa-rotate-${rotation}`]: rotation,
  }

  if (!customIconElement && !iconElement) {
    const PowerIcon: React.FunctionComponent<any> | undefined =
      window.PB_ICONS ? window.PB_ICONS[icon as string] : null

    if (PowerIcon) {
      iconElement = <PowerIcon /> as ReactSVGElement
    } else {
      faClasses[`fa-${icon}`] = icon as string
    }
  }

  const isFA = !iconElement && !customIconElement

  let classes = classnames(
    isFA ? 'pb_icon_kit' : '',
    isFA ? fontStyle : 'pb_custom_icon',
    iconElement ? 'svg-inline--fa' : '',
    color ? `color_${color}` : '',
    globalProps(globalPropsForCss),
    className
  )

  const transformClasses = classnames(
    flip ? flipMap[isFA ? 'fa' : 'svg'][flip] : null,
    pulse ? pulseMap[isFA ? 'fa' : 'svg'] : null,
    rotation ? rotateMap[isFA ? 'fa' : 'svg'][rotation] : null,
    spin ? spinMap[isFA ? 'fa' : 'svg'] : null,
    size ? sizeMap[isFA ? 'fa' : 'svg'][size] : null,
    faBorder ? isFA ? 'fa-border' : 'svg_border' : null,
    fixedWidth ? isFA ? 'fa-fw' : 'svg_fw' : null,
    inverse ? isFA ? 'fa-inverse' : 'svg_inverse' : null,
    listItem ? isFA ? 'fa-li' : 'svg_li' : null,
    pull ? isFA ? `fa-pull-${pull}` : `pull_${pull}` : null,
  )
  classes += ` ${transformClasses}`

  if (isFA) {
    const faClassList: Record<string, unknown> = {
      'fa-border': faBorder,
      'fa-inverse': inverse,
      'fa-li': listItem,
      [`fa-${size}`]: size,
      [`fa-pull-${pull}`]: pull,
    }
    faClassList[`fa-${icon}`] = icon as string
    classes += ` ${classnames(faClassList)}`
  }

  const classesEmoji = classnames(
    'pb_icon_kit_emoji',
    globalProps(globalPropsForCss),
    className
  )

  aria.label ? null : aria.label = `${icon} icon`

  const normalizedAria: { [key: string]: string } = Object.fromEntries(
    Object.entries(aria).map(([key, value]) => [
      key,
      typeof value === "boolean" ? String(value) : value,
    ])
  )
  
  const ariaProps = buildAriaProps(normalizedAria)
  const dataProps: {[key: string]: any} = buildDataProps(data)
  const htmlProps = buildHtmlProps(htmlOptions)
  const eventProps = globalEventProps(props)

  // Add a conditional here to show only the SVG if custom
  const displaySVG = () => {
    if (iconElement || customIconElement)
      return (
        <>
          {
            React.cloneElement(iconElement || customIconElement, {
              ...ariaProps,
              ...dataProps,
              ...htmlProps,
              ...eventProps,
              className: classes,
              id,
              ...(props.tabIndex !== undefined && { tabIndex }),
            })
          }
        </>
      )
    else if (isValidEmoji(icon as string))
      return (
        <>
          <span
              {...ariaProps}
              {...dataProps}
              {...htmlProps}
              {...eventProps}
              className={classesEmoji}
              id={id}
          >
            {icon}
          </span>
        </>
      )
    else
      return (
        <>
          <i
              {...ariaProps}
              {...dataProps}
              {...htmlProps}
              {...eventProps}
              className={classes}
              id={id}
          />
          <span
              {...ariaProps}
              hidden
          />
        </>
      )
  }

  return (
    <>
      {displaySVG()}
    </>
  )
}

export default Icon
