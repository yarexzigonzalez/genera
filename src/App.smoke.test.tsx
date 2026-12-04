// Render smoke tests: each page renders (server-side) without throwing, with empty and demo data.
import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import App from './App'
import { buildSampleData } from './data/sampleClub'
import { emptyData } from './lib/data'
import { StoreProvider } from './lib/store'
import type { ClubData } from './types'

function render(path: string, data: ClubData) {
  return renderToString(
    <MemoryRouter initialEntries={[path]}>
      <StoreProvider initial={data}>
        <App />
      </StoreProvider>
    </MemoryRouter>,
  )
}

const ROUTES = ['/', '/accounts', '/accounts?flag=ownership', '/accounts/instagram', '/checklist', '/checklist?status=todo&priority=high', '/data', '/report', '/signin', '/contact', '/nope']

describe('pages render', () => {
  it.each(ROUTES)('%s with demo data', (path) => {
    const html = render(path, buildSampleData())
    expect(html).toContain('Genera never stores passwords or recovery codes')
  })

  it.each(ROUTES)('%s with no data', (path) => {
    expect(() => render(path, emptyData())).not.toThrow()
  })

  it('shows the Start here guide when empty', () => {
    expect(render('/', emptyData())).toContain('Start here')
  })

  it('filters accounts from a dashboard link', () => {
    const html = render('/accounts?flag=ownership', buildSampleData())
    expect(html).toContain('Linktree')
    expect(html).not.toContain('GroupMe')
  })

  it('report includes inventory, gaps, completed and remaining work', () => {
    const html = render('/report', buildSampleData())
    for (const text of ['Account inventory', 'Gaps still flagged', 'Completed and verified tasks', 'Remaining work', 'Print / Save as PDF', 'Westbrook Robotics Club']) {
      expect(html).toContain(text)
    }
    expect(html).toContain('Jordan transferred server ownership')
  })

  it('contact page shows the team email and names, but hides personal emails until revealed', () => {
    const html = render('/contact', emptyData())
    for (const text of ['genera2app@gmail.com', 'Yarexzi Gonzalez', 'Shreya Kannepalli', 'Sanjana Surisetty', 'Sanjana Undamati', 'AIC @ UW', 'Project Cycles Batch 04']) {
      expect(html).toContain(text)
    }
    expect(html).not.toMatch(/yarexzig@|kannepalli@|surisetty@|undamati05@/)
    expect(html).toContain('href="/contact"') // in the nav
  })

  it('never uses "you are secure" language', () => {
    for (const path of ROUTES) {
      expect(render(path, buildSampleData()).toLowerCase()).not.toMatch(/you are secure|is secure|fully secured/)
    }
  })
})
