import React, {useRef} from 'react'
import classnames from 'classnames'

import { domSafeProps, globalProps, globalInlineProps, GlobalProps } from '../utilities/globalProps'
import {
  buildAriaProps,
  buildCss,
  buildDataProps,
  noop,
  buildHtmlProps } from '../utilities/props'
import { omit, omitBy } from '../utilities/object'

import Icon from '../pb_icon/_icon'
import Checkbox from '../pb_checkbox/_checkbox'
import Flex from '../pb_flex/_flex'
import Radio from '../pb_radio/_radio'
import Card from '../pb_card/_card'

type SelectableCardProps = {
  aria?: { [key: string]: string },
  checked?: boolean,
  children?: React.ReactChild[] | React.ReactChild,
  className?: string,
  customIcon?: {[key: string] :SVGElement},
  dark?: boolean,
  data?: { [key: string]: string },
  disabled?: boolean,
  error?: boolean,
  icon?: boolean,
  htmlOptions?: {[key: string]: string | number | boolean | (() => void)},
  inputId?: string,
  id?: string,
  multi?: boolean,
  name?: string,
  onChange: (event: React.FormEvent<HTMLInputElement>) => void,
  text?: string,
  value?: string,
  variant?: string,
} & GlobalProps

const PADDING_PROPS = ['padding', 'paddingBottom', 'paddingLeft', 'paddingRight', 'paddingTop', 'paddingX', 'paddingY']
// The label is the clickable surface and sets its own cursor, so it needs the cursor prop too
const LABEL_PROPS = [...PADDING_PROPS, 'cursor']
// When set on the wrapper, these replace the label's built-in bottom gap
const WRAPPER_SPACE_PROPS = ['height', 'margin', 'marginBottom', 'marginY', 'maxHeight', 'minHeight']

const SelectableCard = (props: SelectableCardProps) => {
  const {
    aria = {},
    checked = false,
    className,
    customIcon,
    dark = false,
    data = {},
    disabled = false,
    error = false,
    htmlOptions = {},
    icon = false,
    inputId = null,
    multi = true,
    name,
    onChange = noop,
    text,
    value,
    variant = 'default',
  } = props
  const ariaProps = buildAriaProps(aria)
  const dataProps = buildDataProps(data)
  const htmlProps = buildHtmlProps(htmlOptions)

  const classes = classnames(buildCss('pb_selectable_card_kit',
    {
      'checked': checked,
      'disabled': disabled,
      'enabled': !disabled,
    }),
  variant === 'displayInput' ? 'display_input' : '',
  { error },
  dark ? 'dark' : '',
  className
  )

  const displayIcon = () => {
    if (icon === true) {
      return (
        <div className="pb_selectable_card_circle">
          <Icon
              customIcon={customIcon}
              fixedWidth
              icon="check"
          />
        </div>
      )
    }
  }

  const inputRef = useRef(null)
  // Delegate clicks to hidden input from visible one
  const handleClick = () => {
    inputRef.current.click()
  }

  const inputType = multi ? 'checkbox' : 'radio'
  const inputIdPresent = inputId !== null ? inputId : name
  const Input = multi ? Checkbox : Radio

  const filteredProps = {...props}
  delete filteredProps?.inputId
  delete filteredProps?.children
  delete filteredProps?.icon
  delete filteredProps?.error
  delete filteredProps?.dark
  delete filteredProps?.multi
  delete filteredProps?.customIcon
  // Padding stays on the label so it remains inside the card border;
  // every other global prop is applied to the parent wrapper.
  const wrapperProps = omit(filteredProps, PADDING_PROPS)
  const labelOwnProps: GlobalProps = omitBy(filteredProps, (_value, key) => !LABEL_PROPS.includes(key))
  const labelProps: GlobalProps = variant === 'displayInput' ? { ...labelOwnProps, padding: 'none' } : labelOwnProps
  const wrapperOwnsSpace = WRAPPER_SPACE_PROPS.some((key) => wrapperProps[key] != null)
  const { style: htmlStyle, ...restHtmlProps } = htmlProps as { style?: React.CSSProperties }

  return (
    <div
        {...ariaProps}
        {...dataProps}
        {...restHtmlProps}
        className={classnames(classes, globalProps(wrapperProps))}
        style={{ ...htmlStyle, ...globalInlineProps(wrapperProps) }}
    >
      <input
          checked={checked}
          disabled={disabled}
          id={inputIdPresent}
          name={name}
          onChange={onChange}
          ref={inputRef}
          type={inputType}
          value={value}
          {...domSafeProps(filteredProps)}
      />

      <label
          className={classnames(globalProps(labelProps), { mb_none: wrapperOwnsSpace })}
          htmlFor={inputIdPresent}
      >
          {variant === 'displayInput' ? 
            <Flex vertical="center">
              <Flex
                  orientation="column"
                  padding="sm"
                  paddingRight="xs"
                  vertical="center"
              >
                <Input
                    dark={dark}
                >
                  <input
                      checked={checked}
                      disabled={disabled}
                      onClick={handleClick}
                      readOnly
                      type={inputType}
                  />
                </Input>
              </Flex>
              <div className="separator" />
              <div className="psuedo_separator"/>
              <Card
                  borderNone
                  dark={dark}
                  padding="sm"
                  status={error ? 'negative' : null}
              >
                {text ||props.children}
              </Card>
            </Flex>
          :
            text || props.children
             }
          {displayIcon()}
      </label>
    </div>
  )
}
export default SelectableCard
