import { describe, expect, it } from 'vitest'
import { STORAGE_KEY, clearRaw, loadRaw, memoryStore, saveRaw } from './storage'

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
})
