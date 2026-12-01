/**
 * The ONLY module that touches browser storage.
 * Swap the implementation of `KeyValueStore` (or these functions) to move
 * Genera onto a backend later without touching the UI.
 */

export interface KeyValueStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export const STORAGE_KEY = 'genera.data.v1'
/** Keys used before the rename to Genera. Data found under them is moved to STORAGE_KEY on first load. */
export const LEGACY_STORAGE_KEYS = ['clubsec.data.v1']

/** Returns window.localStorage, or an in-memory store if it is unavailable (private mode, tests). */
export function defaultStore(): KeyValueStore {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probe = '__genera_probe__'
      window.localStorage.setItem(probe, '1')
      window.localStorage.removeItem(probe)
      return window.localStorage
    }
  } catch {
    // fall through to memory store
  }
  return memoryStore()
}

export function memoryStore(): KeyValueStore {
  const map = new Map<string, string>()
  return {
    getItem: (k) => (map.has(k) ? map.get(k)! : null),
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  }
}

/** Reads and JSON-parses the saved blob. Returns null when nothing is saved or it is unreadable. */
export function loadRaw(store: KeyValueStore = defaultStore()): unknown {
  try {
    migrateLegacyKeys(store)
    const text = store.getItem(STORAGE_KEY)
    return text == null ? null : JSON.parse(text)
  } catch {
    return null
  }
}

export function saveRaw(value: unknown, store: KeyValueStore = defaultStore()): void {
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(value))
  } catch {
    // Storage full or blocked: the app keeps working in memory for this session.
  }
}

export function clearRaw(store: KeyValueStore = defaultStore()): void {
  try {
    store.removeItem(STORAGE_KEY)
  } catch {
    // ignore
  }
}

/** Moves data saved under an old key (from before the rename) to the current key, once. */
export function migrateLegacyKeys(store: KeyValueStore): void {
  if (store.getItem(STORAGE_KEY) != null) return
  for (const key of LEGACY_STORAGE_KEYS) {
    const text = store.getItem(key)
    if (text == null) continue
    store.setItem(STORAGE_KEY, text)
    store.removeItem(key)
    return
  }
}

// ---- Small preferences (which workspace is open, one-time tokens) ----

export function getPref(key: string, store: KeyValueStore = defaultStore()): string | null {
  try {
    return store.getItem(key)
  } catch {
    return null
  }
}

export function setPref(key: string, value: string | null, store: KeyValueStore = defaultStore()): void {
  try {
    if (value === null) store.removeItem(key)
    else store.setItem(key, value)
  } catch {
    // ignore
  }
}

/** sessionStorage (cleared when the tab closes), with an in-memory fallback. */
export function sessionStore(): KeyValueStore {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) return window.sessionStorage
  } catch {
    // fall through
  }
  return memoryStore()
}
