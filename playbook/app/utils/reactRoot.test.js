import React from 'react'
import ReactDOM from 'react-dom'

import { configure, mount, unmount } from './reactRoot'
import ComponentRegistry from './componentRegistry'

const isReact18 = typeof ReactDOM.createRoot === 'function'

const fakeCreateRoot = () => {
  const root = { render: jest.fn(), unmount: jest.fn() }
  const createRoot = jest.fn(() => root)
  return { createRoot, root }
}

let el
beforeEach(() => {
  el = document.createElement('div')
  document.body.appendChild(el)
})

afterEach(() => {
  configure({})
  delete window.PB_REACT_LEGACY_ROOT
  el.remove()
  jest.restoreAllMocks()
})

describe('reactRoot', () => {
  test('mounts synchronously and unmounts with the app\'s React', () => {
    mount(el, <span>{'Hello'}</span>)
    expect(el.textContent).toBe('Hello')

    unmount(el)
    expect(el.textContent).toBe('')
  })

  test('mounting the same element again updates its tree instead of starting over', () => {
    const didMount = jest.fn()
    class Kit extends React.Component {
      componentDidMount() { didMount() }
      // eslint-disable-next-line react/prop-types
      render() { return <span>{this.props.label}</span> }
    }

    mount(el, <Kit label="One" />)
    mount(el, <Kit label="Two" />)

    expect(el.textContent).toBe('Two')
    expect(didMount).toHaveBeenCalledTimes(1)
    unmount(el)
  })

  test('uses a configured createRoot and keeps one root per element', () => {
    const { createRoot, root } = fakeCreateRoot()
    configure({ createRoot })

    mount(el, <span />)
    mount(el, <span />)
    expect(createRoot).toHaveBeenCalledTimes(1)
    expect(createRoot).toHaveBeenCalledWith(el)
    expect(root.render).toHaveBeenCalledTimes(2)

    unmount(el)
    expect(root.unmount).toHaveBeenCalledTimes(1)

    mount(el, <span />)
    expect(createRoot).toHaveBeenCalledTimes(2)
    unmount(el)
  })

  test('PB_REACT_LEGACY_ROOT forces ReactDOM.render', () => {
    // React 18 logs that ReactDOM.render is deprecated: expected on this path
    jest.spyOn(console, 'error').mockImplementation(() => {})
    const { createRoot } = fakeCreateRoot()
    configure({ createRoot })
    window.PB_REACT_LEGACY_ROOT = true

    mount(el, <span>{'Legacy'}</span>)
    expect(createRoot).not.toHaveBeenCalled()
    expect(el.textContent).toBe('Legacy')

    unmount(el)
    expect(el.textContent).toBe('')
  })

  test('calls createRoot from react-dom with the client entry point flag set, then restores it', () => {
    const internals = ReactDOM.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED
    const before = internals.usingClientEntryPoint
    const original = ReactDOM.createRoot
    const { root } = fakeCreateRoot()
    let flagDuringCall
    ReactDOM.createRoot = jest.fn(() => {
      flagDuringCall = internals.usingClientEntryPoint
      return root
    })

    try {
      mount(el, <span />)
    } finally {
      if (original) ReactDOM.createRoot = original
      else delete ReactDOM.createRoot
    }

    expect(flagDuringCall).toBe(true)
    expect(internals.usingClientEntryPoint).toBe(before)
    expect(root.render).toHaveBeenCalledTimes(1)
    unmount(el)
    expect(root.unmount).toHaveBeenCalledTimes(1)
  })

  ;(isReact18 ? test : test.skip)('React 18: mounts with createRoot without warnings', () => {
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {})

    mount(el, <span>{'Root'}</span>)
    expect(el.textContent).toBe('Root')
    // A legacy root stores itself here; createRoot does not
    expect(el._reactRootContainer).toBeUndefined()
    unmount(el)
    expect(el.textContent).toBe('')

    expect(errors).not.toHaveBeenCalled()
  })
})

describe('ComponentRegistry', () => {
  // eslint-disable-next-line react/no-multi-comp, react/prop-types
  const Kit = ({ label }) => <span>{label}</span>

  beforeAll(() => ComponentRegistry.register('PbRootTestKit', Kit))
  afterEach(() => jest.useRealTimers())

  const mountPoint = () => {
    el.innerHTML = '<div data-pb-react-component="PbRootTestKit" data-pb-react-props=\'{"label":"From Rails"}\'></div>'
    return el.firstChild
  }

  test('mounts and unmounts kits through the helper', () => {
    jest.useFakeTimers()
    const node = mountPoint()

    ComponentRegistry.mountComponents(el)
    jest.runAllTimers()
    expect(node.textContent).toBe('From Rails')
    expect(node.getAttribute('data-pb-react-mounted')).toBe('true')

    ComponentRegistry.unmountWithin(el)
    expect(node.textContent).toBe('')
    expect(node.hasAttribute('data-pb-react-mounted')).toBe(false)
  })

  test('configure passes an app\'s createRoot to the helper', () => {
    jest.useFakeTimers()
    const { createRoot, root } = fakeCreateRoot()
    ComponentRegistry.configure({ createRoot })
    const node = mountPoint()

    ComponentRegistry.mountComponents(el)
    jest.runAllTimers()
    expect(createRoot).toHaveBeenCalledWith(node)

    ComponentRegistry.unmountWithin(el)
    expect(root.unmount).toHaveBeenCalledTimes(1)
  })
})
