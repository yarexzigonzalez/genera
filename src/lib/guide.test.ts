import { describe, expect, it } from 'vitest'
import { GUIDE, searchGuide } from './guide.js'

describe('searchGuide', () => {
  it('finds the right section for common questions', () => {
    expect(searchGuide('how do I mark a task done')[0].id).toBe('mark-done')
    expect(searchGuide('where do I add an account')[0].id).toBe('add-accounts')
    expect(searchGuide('print a pdf report')[0].id).toBe('report')
    expect(searchGuide('invite another officer')[0].id).toBe('data')
  })

  it('returns nothing for unrelated text and respects the limit', () => {
    expect(searchGuide('zzzz qqqq')).toEqual([])
    expect(searchGuide('account', 1)).toHaveLength(1)
  })

  it('has unique ids and app routes', () => {
    expect(new Set(GUIDE.map((g) => g.id)).size).toBe(GUIDE.length)
    expect(GUIDE.every((g) => g.route.startsWith('/'))).toBe(true)
  })
})
