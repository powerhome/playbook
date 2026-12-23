import { renderToStaticMarkup } from 'react-dom/server'
import { getAllIcons } from './allicons'
import { angleDownString } from './iconStrings'

test('angleDownString matches the angleDown JSX icon', () => {
  expect(angleDownString).toBe(renderToStaticMarkup(getAllIcons().angleDown.icon))
})
