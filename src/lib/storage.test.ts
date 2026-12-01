import { describe, expect, it } from 'vitest'
import { LEGACY_STORAGE_KEYS, STORAGE_KEY, clearRaw, loadRaw, memoryStore, saveRaw } from './storage.js'

describe('storage', () => {
  it('returns null when nothing is saved', () => {
    expect(loadRaw(memoryStore())).toBeNull()
  })

  it('round-trips a value', () => {
    const store = memoryStore()
    saveRaw({ a: 1 }, store)
    expect(loadRaw(store)).toEqual({ a: 1 })
  })

  it('returns null for corrupt JSON instead of throwing', () => {
    const store = memoryStore()
    store.setItem(STORAGE_KEY, '{not json')
    expect(loadRaw(store)).toBeNull()
  })

  it('clears saved data', () => {
    const store = memoryStore()
    saveRaw({ a: 1 }, store)
    clearRaw(store)
    expect(loadRaw(store)).toBeNull()
  })

  it('moves data saved under the old ClubSec key to the Genera key', () => {
    const store = memoryStore()
    store.setItem(LEGACY_STORAGE_KEYS[0], JSON.stringify({ a: 1 }))
    expect(loadRaw(store)).toEqual({ a: 1 })
    expect(store.getItem(STORAGE_KEY)).toBe(JSON.stringify({ a: 1 }))
    expect(store.getItem(LEGACY_STORAGE_KEYS[0])).toBeNull()
  })

  it('never overwrites newer Genera data with old data', () => {
    const store = memoryStore()
    store.setItem(STORAGE_KEY, JSON.stringify({ new: true }))
    store.setItem(LEGACY_STORAGE_KEYS[0], JSON.stringify({ old: true }))
    expect(loadRaw(store)).toEqual({ new: true })
  })
})
