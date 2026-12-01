import { describe, expect, it } from 'vitest'
import { buildSampleData } from '../../data/sampleClub.js'
import { syncTasks } from '../rules.js'
import type { ClubData } from '../../types.js'
import { accessToRow, accountToRow, diffClubData, isEmptyDiff, rowsToClubData, taskToRow } from './rows.js'

const CLUB = '11111111-1111-1111-1111-111111111111'
const sample = (): ClubData => syncTasks(buildSampleData())

describe('row mapping', () => {
  it('round-trips the sample club through database rows', () => {
    const d = sample()
    const back = rowsToClubData(
      d.clubName,
      d.accounts.map((a) => accountToRow(CLUB, a)),
      d.accessEntries.map((e) => accessToRow(CLUB, e)),
      d.tasks.map((t) => taskToRow(CLUB, t)),
    )
    expect(back).toEqual(d)
  })

  it('keeps the AI-suggested marker', () => {
    const d = sample()
    d.tasks[0] = { ...d.tasks[0], aiSuggested: true }
    const row = taskToRow(CLUB, d.tasks[0])
    expect(row.ai_suggested).toBe(true)
    expect(rowsToClubData('', [], [], [row]).tasks[0].aiSuggested).toBe(true)
  })

  it('uses snake_case columns that match the migration', () => {
    expect(Object.keys(accountToRow(CLUB, sample().accounts[0])).sort()).toEqual(
      ['ai_suggested', 'category', 'club_id', 'id', 'incoming_access', 'notes', 'ownership_status', 'purpose', 'recovery_status', 'responsible_owner', 'service_name'].sort(),
    )
  })
})

describe('diffClubData', () => {
  it('is empty when nothing changed', () => {
    const d = sample()
    expect(isEmptyDiff(diffClubData(d, structuredClone(d)))).toBe(true)
  })

  it('finds new, edited, and removed rows', () => {
    const prev = sample()
    const next = structuredClone(prev)
    next.accounts[0] = { ...next.accounts[0], notes: 'changed' }
    next.accessEntries = next.accessEntries.filter((e) => e.id !== 'drive-1')
    next.tasks.push({ ...next.tasks[0], id: 'manual-x', title: 'New one', source: 'manual' })
    next.clubName = 'Renamed'
    const d = diffClubData(prev, next)
    expect(d.clubName).toBe('Renamed')
    expect(d.upsert.accounts.map((a) => a.id)).toEqual([prev.accounts[0].id])
    expect(d.remove.accessEntries).toEqual(['drive-1'])
    expect(d.upsert.tasks.map((t) => t.id)).toEqual(['manual-x'])
    expect(d.remove.accounts).toEqual([])
  })

  it('removes everything when the club is reset', () => {
    const prev = sample()
    const d = diffClubData(prev, { ...prev, accounts: [], accessEntries: [], tasks: [] })
    expect(d.remove.accounts).toHaveLength(prev.accounts.length)
    expect(d.remove.tasks).toHaveLength(prev.tasks.length)
  })
})
