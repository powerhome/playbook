// Mounts and unmounts React trees for the component registry on React 17 and 18.
// React 18 (createRoot is on react-dom): one root per element, created with createRoot.
// React 17, or window.PB_REACT_LEGACY_ROOT === true: ReactDOM.render, as before.
// An app can pass its own createRoot (from react-dom/client) with configure.
// It only applies to elements mounted after the call; mounted elements keep their roots.
// Sister file exists in playbook-website. Any changes here should be reflected there.

// Not react-dom/client: it doesn't exist in React 17, so apps on 17 would fail to build
import ReactDOM from 'react-dom'

const roots = new WeakMap()
let configuredCreateRoot = null

export function configure({ createRoot } = {}) {
  configuredCreateRoot = typeof createRoot === 'function' ? createRoot : null
}

// React 18 warns when createRoot comes from react-dom instead of react-dom/client.
// react-dom/client sets this same flag around its own call.
function createRootFromReactDom(el) {
  const internals = ReactDOM.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED
  const canFlag = internals !== null && typeof internals === 'object'
  const previous = canFlag ? internals.usingClientEntryPoint : undefined
  if (canFlag) internals.usingClientEntryPoint = true
  try {
    return ReactDOM.createRoot(el)
  } finally {
    if (canFlag) internals.usingClientEntryPoint = previous
  }
}

function resolveCreateRoot() {
  if (typeof window !== 'undefined' && window.PB_REACT_LEGACY_ROOT === true) return null
  if (configuredCreateRoot) return configuredCreateRoot
  if (typeof ReactDOM.createRoot === 'function') return createRootFromReactDom
  return null
}

export function mount(el, element) {
  let root = roots.get(el)
  if (!root) {
    const createRoot = resolveCreateRoot()
    if (!createRoot) {
      // React 17 fallback
      // eslint-disable-next-line react/no-deprecated
      ReactDOM.render(element, el)
      return
    }
    root = createRoot(el)
    roots.set(el, root)
  }

  // A root renders later; ReactDOM.render rendered right away. Turbo and Stimulus code
  // reads a kit's DOM straight after mounting, so render synchronously.
  if (typeof ReactDOM.flushSync === 'function') {
    ReactDOM.flushSync(() => root.render(element))
  } else {
    root.render(element)
  }
}

export function unmount(el) {
  const root = roots.get(el)
  if (root) {
    roots.delete(el)
    root.unmount()
    return
  }

  // React 17 fallback
  // eslint-disable-next-line react/no-deprecated
  if (typeof ReactDOM.unmountComponentAtNode === 'function') ReactDOM.unmountComponentAtNode(el)
}
