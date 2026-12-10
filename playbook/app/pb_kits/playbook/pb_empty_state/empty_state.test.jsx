import fs from 'fs'
import path from 'path'
import React from 'react'
import { render, screen } from '../utilities/test-utils'

import { EmptyState } from 'playbook-ui'


test('returns namespaced class name', () => {
  render(
    <EmptyState
        data={{ testid: 'primary-test' }}
        text="some text"
    />
  )

  const kit = screen.getByTestId('primary-test')
  expect(kit).toHaveClass('pb_empty_state_kit')
})

test('applies htmlOptions to the root element', () => {
  render(
    <EmptyState
        data={{ testid: 'html-options-test' }}
        htmlOptions={{ title: 'empty state title' }}
    />
  )

  expect(screen.getByTestId('html-options-test')).toHaveAttribute('title', 'empty state title')
})
test('renders the default image from the same SVG file as the Rails kit', () => {
  render(
    <EmptyState
        data={{ testid: 'default-image-test' }}
        image="default"
    />
  )

  const svg = fs.readFileSync(path.join(__dirname, 'utilities/computer_fly_no_branding.svg'), 'utf8')
  const img = screen.getByTestId('default-image-test').querySelector('img')
  expect(img).toHaveAttribute('src', `data:image/svg+xml,${encodeURIComponent(svg)}`)
})
