/**
 * Prompt-injection pre-filter using Llama Prompt Guard 2 (86M) on Groq.
 * It flags security vocabulary ("password", "admin", "remove access") a lot,
 * so a high score only WARNS and limits the agent to read-only tools. It never hard-blocks.
 */
import type { ModelClient } from './model.js'

export const GUARD_THRESHOLD = 0.85
const CHUNK_CHARS = 1800 // roughly 512 tokens
const MAX_CHUNKS = 4

/** Splits text into ~512-token chunks on paragraph/sentence boundaries. */
export function chunkText(text: string, size = CHUNK_CHARS): string[] {
  const chunks: string[] = []
  let current = ''
  for (const piece of text.split(/(?<=[.!?\n])\s+/)) {
    if ((current + ' ' + piece).length > size && current) {
      chunks.push(current.trim())
      current = ''
    }
    if (piece.length > size) {
      for (let i = 0; i < piece.length; i += size) chunks.push(piece.slice(i, i + size))
      continue
    }
    current += (current ? ' ' : '') + piece
  }
  if (current.trim()) chunks.push(current.trim())
  return chunks
}

/** Reads the classifier's reply: a probability, or a label. */
export function parseGuardScore(content: string): number | null {
  const num = content.match(/\d*\.\d+|\b[01]\b/)
  if (num) {
    const v = Number(num[0])
    if (v >= 0 && v <= 1) return v
  }
  if (/malicious|injection|jailbreak/i.test(content)) return 1
  if (/benign|safe/i.test(content)) return 0
  return null
}

/** Highest injection score across the text's chunks, or null if the check couldn't run. */
export async function promptGuardScore(guard: ModelClient, text: string): Promise<number | null> {
  const chunks = chunkText(text).slice(0, MAX_CHUNKS)
  let max: number | null = null
  for (const chunk of chunks) {
    try {
      const res = await guard.chat({ messages: [{ role: 'user', content: chunk }], maxTokens: 8 })
      const score = parseGuardScore(res.content)
      if (score !== null) max = Math.max(max ?? 0, score)
    } catch {
      return max // fail open: the structural defense (humans approve everything) still applies
    }
  }
  return max
}
