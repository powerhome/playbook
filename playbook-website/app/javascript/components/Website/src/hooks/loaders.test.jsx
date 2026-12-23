import { ComponentShowLoader, GuidePageLoader } from './loaders'

const origin = 'https://playbook.test'

beforeEach(() => {
  global.fetch = jest.fn(() => Promise.resolve({ json: () => Promise.resolve({}) }))
})
afterEach(() => { delete global.fetch })

const loadKit = (params, path = '/kits/button/react') =>
  ComponentShowLoader({ params, request: { url: `${origin}${path}` } })

const loadGuide = (params, path = '/guides/getting_started/x') =>
  GuidePageLoader({ params, request: { url: `${origin}${path}` } })

test('fetches kit JSON for normal and advanced_table routes, forwarding the query', async () => {
  await loadKit({ name: 'button', platform: 'rails' }, '/kits/button/rails?sort=asc')
  await loadKit({ name: 'default', platform: 'react' }, '/kits/advanced_table/default/react')
  expect(fetch.mock.calls).toEqual([
    ['/kits/button/rails.json?sort=asc'],
    ['/kits/advanced_table/default/react.json'],
  ])
})

test('maps legacy swift platform to rails and defaults to react', async () => {
  await loadKit({ name: 'button', platform: 'swift' })
  await loadKit({ name: 'button' })
  expect(fetch.mock.calls).toEqual([['/kits/button/rails.json'], ['/kits/button/react.json']])
})

test('encodes decoded params so they cannot add path segments', async () => {
  await loadKit({ name: '../../beta//evil.example', platform: 'react' })
  await loadKit({ name: 'button', platform: '../../beta//evil.example' })
  await loadGuide({ page: '../../beta//evil.example' })
  expect(fetch.mock.calls).toEqual([
    ['/kits/..%2F..%2Fbeta%2F%2Fevil.example/react.json'],
    ['/kits/button/..%2F..%2Fbeta%2F%2Fevil.example.json'],
    ['/guides/getting_started/..%2F..%2Fbeta%2F%2Fevil.example.json'],
  ])
})

test('rejects empty and dot-segment params without fetching', async () => {
  await expect(loadKit({ name: '..', platform: 'react' })).rejects.toThrow('Invalid route parameter')
  await expect(loadKit({ name: '.', platform: 'react' })).rejects.toThrow('Invalid route parameter')
  await expect(loadGuide({ page: '..' })).rejects.toThrow('Invalid route parameter')
  await expect(loadGuide({})).rejects.toThrow('Invalid route parameter')
  expect(fetch).not.toHaveBeenCalled()
})

test('keeps guide slugs with reserved characters working', async () => {
  await loadGuide({ page: 'rails_&_react_setup' })
  await loadGuide({ page: 'color' }, '/guides/design_guidelines/color')
  expect(fetch.mock.calls).toEqual([
    ['/guides/getting_started/rails_%26_react_setup.json'],
    ['/guides/design_guidelines/color.json'],
  ])
})
