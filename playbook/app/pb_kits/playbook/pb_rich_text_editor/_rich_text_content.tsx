import React, { useMemo } from 'react'
import classnames from 'classnames'

type RichTextMention = {
  id: string,
  label: string,
}

type RichTextContentProps = {
  className?: string,
  html?: string,
  id?: string,
  renderMention?: (mention: RichTextMention) => React.ReactNode,
}

const ALLOWED_TAGS = new Set([
  'a',
  'blockquote',
  'br',
  'code',
  'del',
  'div',
  'em',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'hr',
  'i',
  'img',
  'li',
  'mark',
  'ol',
  'p',
  'pre',
  's',
  'span',
  'strike',
  'strong',
  'sub',
  'sup',
  'u',
  'ul',
])

const DROPPED_TAGS = new Set(['embed', 'iframe', 'link', 'meta', 'object', 'script', 'style'])
const VOID_TAGS = new Set(['br', 'hr', 'img'])

const ALLOWED_ATTRIBUTES: { [tag: string]: string[] } = {
  a: ['href', 'rel', 'target'],
  div: ['class'],
  img: ['alt', 'src', 'title'],
  span: ['class', 'data-id', 'data-label', 'data-type'],
}

// Class tokens kept on div/span. Tiptap's own extensions write none; `mention` is the class its
// docs configure on Mention. Any other token could pull in a global Playbook class (overlays,
// position, z-index) and is dropped.
const ALLOWED_CLASSES = new Set(['mention'])

const TEXT_ALIGN = /(?:^|;)\s*text-align\s*:\s*(center|justify|left|right)\s*(?:;|$)/i
const BACKGROUND_COLOR = /(?:^|;)\s*background-color\s*:\s*([^;]+)/i
const SAFE_COLOR = /^(?:#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})|[a-z]+|(?:rgb|hsl)a?\([\d.%\s,/]+\))$/i
const UNSAFE_COLOR_NAME = /^(?:expression|javascript|url|vbscript)$/i

const textAlignFor = (element: Element): string | null => {
  const style = element.getAttribute('style')
  if (!style) return null
  const match = style.match(TEXT_ALIGN)
  return match ? match[1].toLowerCase() : null
}

const safeColor = (value: string | null): string | null => {
  if (!value) return null
  const color = value.trim()
  if (!SAFE_COLOR.test(color) || UNSAFE_COLOR_NAME.test(color)) return null
  return color
}

const highlightColorFor = (element: Element): string | null => {
  const fromData = safeColor(element.getAttribute('data-color'))
  if (fromData) return fromData

  const style = element.getAttribute('style')
  if (!style) return null
  const match = style.match(BACKGROUND_COLOR)
  return match ? safeColor(match[1]) : null
}

const SAFE_LINK_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:'])
const SAFE_IMAGE_PROTOCOLS = new Set(['http:', 'https:'])

// The URL parser strips tabs, newlines, and control characters the same way navigation does.
// Relative URLs resolve against the page and keep its protocol.
const isSafeUrl = (value: string, isImage: boolean): boolean => {
  try {
    const { protocol } = new URL(value, window.location.href)
    if (isImage && protocol === 'data:') return /^\s*data:image\//i.test(value)
    return (isImage ? SAFE_IMAGE_PROTOCOLS : SAFE_LINK_PROTOCOLS).has(protocol)
  } catch {
    return false
  }
}

const mentionFrom = (element: Element): RichTextMention | null => {
  if (element.tagName.toLowerCase() !== 'span') return null
  if (element.getAttribute('data-type') !== 'mention') return null
  if (!element.hasAttribute('data-id')) return null

  const label = element.getAttribute('data-label') || element.textContent?.replace(/^@/, '') || ''
  return {
    id: element.getAttribute('data-id') || '',
    label,
  }
}

const attributesFor = (element: Element): { [name: string]: string } => {
  const tag = element.tagName.toLowerCase()
  const allowed = ALLOWED_ATTRIBUTES[tag] || []
  const attributes: { [name: string]: string } = {}

  allowed.forEach((name) => {
    const value = element.getAttribute(name)
    if (value == null) return
    if ((name === 'href' || name === 'src') && !isSafeUrl(value, tag === 'img')) return
    if (name === 'class') {
      const classes = value.split(/\s+/).filter((token) => ALLOWED_CLASSES.has(token))
      if (classes.length) attributes.class = classes.join(' ')
      return
    }
    attributes[name] = value
  })

  if (tag === 'a') {
    // Any target other than _self (or empty) can open a new browsing context with window.opener set.
    // Same-tab targets stay explicit so a page <base target> can't reopen them elsewhere, and every
    // link gets noopener in case it inherits a <base target>.
    const target = attributes.target?.trim().toLowerCase()
    const opensNewContext = target != null && target !== '' && target !== '_self'
    if (target != null) attributes.target = opensNewContext ? '_blank' : '_self'
    const rel = new Set(
      (attributes.rel || '')
        .toLowerCase()
        .split(/\s+/)
        .filter((token) => token && token !== 'opener')
    )
    rel.add('noopener')
    if (opensNewContext) rel.add('noreferrer')
    attributes.rel = Array.from(rel).join(' ')
  }

  return attributes
}

const nodesToReact = (
  nodes: NodeListOf<ChildNode>,
  keyPrefix: string,
  renderMention?: RichTextContentProps['renderMention']
): React.ReactNode[] => {
  const nodeToReact = (
    node: ChildNode,
    key: string
  ): React.ReactNode | React.ReactNode[] | null => {
    if (node.nodeType === Node.TEXT_NODE) return node.nodeValue

    if (node.nodeType !== Node.ELEMENT_NODE) return null

    const element = node as Element
    const tag = element.tagName.toLowerCase()
    if (DROPPED_TAGS.has(tag)) return null

    const mention = mentionFrom(element)
    if (mention && renderMention) {
      const rendered = renderMention(mention)
      return React.isValidElement(rendered)
        ? React.cloneElement(rendered, { key })
        : <React.Fragment key={key}>{rendered}</React.Fragment>
    }

    const children = nodesToReact(element.childNodes, key, renderMention)

    if (!ALLOWED_TAGS.has(tag)) return children

    const attributes = attributesFor(element)
    if (tag === 'img' && !attributes.src) return null

    const textAlign = textAlignFor(element)
    const highlightColor = tag === 'mark' ? highlightColorFor(element) : null
    const props: { [name: string]: unknown } = { key }
    Object.entries(attributes).forEach(([name, value]) => {
      props[name === 'class' ? 'className' : name] = value
    })
    if (highlightColor || textAlign) {
      const style: { backgroundColor?: string, textAlign?: string } = {}
      if (highlightColor) style.backgroundColor = highlightColor
      if (textAlign) style.textAlign = textAlign
      props.style = style
    }
    if (VOID_TAGS.has(tag)) return React.createElement(tag, props)

    return React.createElement(tag, props, ...children)
  }

  return Array.from(nodes).flatMap((node, index) => {
    const rendered = nodeToReact(node, `${keyPrefix}-${index}`)
    if (Array.isArray(rendered)) return rendered
    return rendered == null ? [] : [rendered]
  })
}

const RichTextContent = ({
  className,
  html = '',
  id,
  renderMention,
}: RichTextContentProps): React.ReactElement => {
  const content = useMemo(() => (
    html
      ? nodesToReact(new DOMParser().parseFromString(html, 'text/html').body.childNodes, 'rte', renderMention)
      : null
  ), [html, renderMention])

  return (
    <div
        className={classnames('tiptap-content', className)}
        id={id}
    >
      {content}
    </div>
  )
}

export default RichTextContent
export type { RichTextMention }
