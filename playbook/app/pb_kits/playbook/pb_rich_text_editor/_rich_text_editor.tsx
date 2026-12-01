import React, { useEffect, useState, useRef } from 'react'
import classnames from 'classnames'

import Caption from '../pb_caption/_caption'
import colors from '../tokens/exports/_colors.module.scss'
import { globalProps, GlobalProps } from '../utilities/globalProps'
import { buildAriaProps, buildDataProps, buildHtmlProps } from '../utilities/props'
import {
  createMarkdownToHTML,
  handleMarkdownPaste,
} from './TipTap/markdownPaste'
import type { MarkdownDependencies } from './TipTap/markdownPaste'
import RichTextContent from './_rich_text_content'
import TipTapEditor from './_tiptap_editor'

type RichTextEditorProps = {
  aria?: { [key: string]: string },
  advancedEditor?: any,
  advancedEditorToolbar?: boolean,
  toolbarBottom?: boolean,
  children?: React.ReactNode | React.ReactNode[],
  className?: string,
  data?: { [key: string]: string },
  focus?: boolean,
  htmlOptions?: { [key: string]: string | number | boolean | (() => void) },
  inputOptions?: { [key: string]: string | number | boolean | (() => void) },
  id?: string,
  inline?: boolean,
  label?: string,
  markdownSupport?: MarkdownDependencies,
  extensions?: { [key: string]: string }[],
  name?: string,
  onChange: (html: string, text: string) => void,
  placeholder?: string,
  inputHeight?: "sm" | "md" | "lg",
  inputMinHeight?: "sm" | "md" | "lg",
  requiredIndicator?: boolean,
  simple?: boolean,
  sticky?: boolean,
  template: string,
  value?: string,
  maxWidth?: string
} & GlobalProps

const RichTextEditor = (props: RichTextEditorProps): React.ReactElement => {
  const {
    aria = {},
    advancedEditor,
    advancedEditorToolbar = true,
    toolbarBottom = false,
    children,
    className,
    data = {},
    focus = false,
    htmlOptions = {},
    id,
    inline = false,
    extensions,
    inputHeight,
    inputMinHeight,
    simple = false,
    sticky = false,
    maxWidth = "md",
    requiredIndicator = false,
    label,
    markdownSupport,
  } = props

  const ariaProps = buildAriaProps(aria),
    dataProps = buildDataProps(data),
    [showToolbarOnFocus, setShowToolbarOnFocus] = useState(false),
    containerRef = useRef<HTMLDivElement>(null)

  const htmlProps = buildHtmlProps(htmlOptions)

  const fieldId = id ? (id as string) : null
  const labelElementId = fieldId ? `${fieldId}-label` : undefined
  useEffect(() => {
    if (!advancedEditor || !fieldId || !labelElementId) return

    const dom = advancedEditor.view?.dom as HTMLElement | undefined
    if (!dom) return

    dom.setAttribute("aria-labelledby", labelElementId)
    dom.setAttribute("role", "textbox")
    dom.setAttribute("aria-multiline", "true")
  }, [advancedEditor, fieldId, labelElementId])

  useEffect(() => {
    if (!markdownSupport) return

    const editorElement = advancedEditor?.view?.dom
    if (!editorElement) return
    const markdownToHTML = createMarkdownToHTML(
      markdownSupport.parser,
      markdownSupport.serializer
    )

    const handleMarkdownSupport = (event: ClipboardEvent) => {
      handleMarkdownPaste(
        event,
        (html) => advancedEditor.chain().focus().insertContent(html).run(),
        markdownToHTML
      )
    }
    editorElement.addEventListener("paste", handleMarkdownSupport, true)

    return () => {
      editorElement.removeEventListener("paste", handleMarkdownSupport, true)
    }
  }, [advancedEditor, markdownSupport])

  //===========focus prop with advanced editor=================
  const isClickInPopover = (event: Event): boolean => {
    return !!(event.target as Element).closest('.pb_tiptap_toolbar_dropdown_popover')
  }

  const isClickInContainer = (event: Event): boolean => {
    return !!(containerRef.current && containerRef.current.contains(event.target as Node))
  }

  useEffect(() => {
    if (!advancedEditor || !focus) return

    const handleFocus = () => setShowToolbarOnFocus(true)

    const handleClickOutside = (event: Event) => {
      if (isClickInContainer(event) || isClickInPopover(event)) return
      setShowToolbarOnFocus(false)
    }

    const editorElement = advancedEditor?.view?.dom
    if (editorElement) {
      editorElement.addEventListener('focus', handleFocus)
    }

    document.addEventListener('mousedown', handleClickOutside)

    return () => {
      if (editorElement) {
        editorElement.removeEventListener('focus', handleFocus)
      }
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [advancedEditor, focus])

  //============= end focus prop with advanced editor=================

  // Generate CSS classes
  const css = classnames(
    'pb_rich_text_editor_kit',
    {
      simple: simple,
      'focus-editor-targets': focus,
      sticky: sticky,
      inline: inline,
      'toolbar-bottom': toolbarBottom,
    },
    globalProps(props, { maxWidth }),
    className
  )

  // Determine if toolbar should be shown
  const shouldShowToolbar = focus && advancedEditor ? showToolbarOnFocus : advancedEditorToolbar

  return (
    <div
        {...ariaProps}
        {...dataProps}
        {...htmlProps}
        className={css}
        ref={focus ? containerRef : undefined}
    >
    {label && (
      <label
          {...(fieldId ? { htmlFor: fieldId, id: labelElementId } : {})}
          onMouseDown={(e) => {
            if (!advancedEditor || !fieldId) return
            e.preventDefault()
            advancedEditor.commands.focus()
          }}
      >
        {
          requiredIndicator ? (
            <Caption className="pb_text_input_kit_label"
                color="lighter"
                marginBottom="xs"
            >
              {label} <span style={{ color: `${colors.error}` }}>*</span>
            </Caption>
          ) : (
            <Caption
                className="pb_text_input_kit_label"
                color="lighter"
                marginBottom="xs"
                text={label}
            />
          )
        }

      </label>
    )}
      {advancedEditor && (
        <TipTapEditor
            editor={advancedEditor}
            extensions={extensions}
            inputHeight={inputHeight}
            inputMinHeight={inputMinHeight}
            shouldShowToolbar={shouldShowToolbar}
            simple={simple}
            sticky={sticky}
        >
          {children}
        </TipTapEditor>
      )}
    </div>
  )
}

export default Object.assign(RichTextEditor, { Content: RichTextContent })
