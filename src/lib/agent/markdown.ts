/**
 * Turns the model's markdown into a small, safe structure the panel can render:
 * short paragraphs, bullet and numbered lists, and bold/italic/code text.
 * Headings become bold lines, tables become bullets, links become plain text,
 * and any leftover markdown symbols (**, #, ```, |) are removed.
 */
export interface Span {
  text: string
  bold?: boolean
  italic?: boolean
  code?: boolean
}

export type Block =
  | { kind: 'p'; spans: Span[] }
  | { kind: 'heading'; spans: Span[] }
  | { kind: 'ul' | 'ol'; items: Span[][] }

/** Paragraphs longer than this are split at sentence ends, so replies stay easy to scan. */
const MAX_PARAGRAPH = 280

export function parseMarkdown(src: string): Block[] {
  const blocks: Block[] = []
  let para: string[] = []
  let list: { kind: 'ul' | 'ol'; items: string[] } | null = null

  const flushPara = () => {
    const text = para.join(' ').trim()
    para = []
    for (const chunk of splitLong(text)) blocks.push({ kind: 'p', spans: parseInline(chunk) })
  }
  const flushList = () => {
    if (list?.items.length) blocks.push({ kind: list.kind, items: list.items.map(parseInline) })
    list = null
  }
  const flush = () => {
    flushPara()
    flushList()
  }
  const addItem = (kind: 'ul' | 'ol', text: string) => {
    flushPara()
    if (list && list.kind !== kind) flushList()
    list ??= { kind, items: [] }
    list.items.push(text)
  }

  // <br> is a line break, except inside a table row, where it just separates words.
  const lines = src
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .flatMap((l) => (l.trim().startsWith('|') ? [l.replace(/<br\s*\/?>/gi, ' ')] : l.split(/<br\s*\/?>/i)))
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]
    const line = raw.trim()

    if (!line || /^```/.test(line) || /^([-*_])(\s*\1){2,}$/.test(line)) {
      flush() // blank line, code fence, or horizontal rule
      continue
    }

    // Tables: header row + separator row, then data rows → "Header: value; Header: value" bullets.
    if (line.startsWith('|') && /^\|?\s*:?-{2,}/.test(lines[i + 1]?.trim() ?? '')) {
      flushPara()
      const headers = cells(line)
      i++
      while (i + 1 < lines.length && lines[i + 1].trim().startsWith('|')) {
        const row = cells(lines[++i].trim())
        const parts = row.map((v, c) => (headers[c] && c > 0 ? `${headers[c]}: ${v}` : v)).filter((v) => v.trim())
        addItem('ul', parts.join('; '))
      }
      flushList()
      continue
    }

    const heading = line.match(/^#{1,6}\s+(.*?)\s*#*$/)
    if (heading) {
      flush()
      blocks.push({ kind: 'heading', spans: parseInline(heading[1]) })
      continue
    }

    const bullet = line.match(/^(?:[-*+•])\s+(?:\[[ xX]\]\s+)?(.*)$/)
    if (bullet) {
      addItem('ul', bullet[1])
      continue
    }
    const numbered = line.match(/^\d+[.)]\s+(.*)$/)
    if (numbered) {
      addItem('ol', numbered[1])
      continue
    }

    const text = line.replace(/^>\s?/, '') // blockquote marker
    if (list && /^\s{2,}/.test(raw)) {
      // Indented continuation of the previous list item.
      const items: string[] = (list as { items: string[] }).items
      items[items.length - 1] += ` ${text}`
      continue
    }
    flushList()
    para.push(text)
  }
  flush()
  return blocks
}

function cells(row: string): string[] {
  return row.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
}

function splitLong(text: string): string[] {
  if (!text) return []
  if (text.length <= MAX_PARAGRAPH) return [text]
  const sentences = text.match(/[^.!?]+(?:[.!?]+["')\]]*|$)\s*/g) ?? [text]
  const out: string[] = []
  let current = ''
  for (const s of sentences) {
    if (current && current.length + s.length > MAX_PARAGRAPH) {
      out.push(current.trim())
      current = ''
    }
    current += s
  }
  if (current.trim()) out.push(current.trim())
  return out
}

const INLINE = /`([^`]+)`|\*\*(.+?)\*\*|__(.+?)__|(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])|(?<![\w_])_(?!\s)(.+?)(?<!\s)_(?![\w_])/g

/** Bold, italic and code spans. Links keep only their text. Stray markers are dropped. */
export function parseInline(src: string): Span[] {
  const text = src
    .replace(/!?\[([^\]]+)\]\([^)]*\)/g, '$1') // [text](url) → text
    .replace(/\\([*_`#|\\])/g, (_, c: string) => `\u0000${c.charCodeAt(0)}\u0000`) // protect escaped symbols
  const spans: Span[] = []
  let last = 0
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) spans.push({ text: text.slice(last, m.index) })
    if (m[1] !== undefined) spans.push({ text: m[1], code: true })
    else if (m[2] !== undefined || m[3] !== undefined) spans.push(...parseInline(m[2] ?? m[3]).map((s) => ({ ...s, bold: true })))
    else spans.push(...parseInline(m[4] ?? m[5]).map((s) => ({ ...s, italic: true })))
    last = m.index + m[0].length
  }
  if (last < text.length) spans.push({ text: text.slice(last) })
  return spans
    .map((s) => ({ ...s, text: s.code ? restore(s.text) : restore(stripStray(s.text)) }))
    .filter((s) => s.text)
}

function stripStray(s: string): string {
  return s.replace(/\*{2,}|_{2,}|`+/g, '').replace(/(^|\s)#+(?=\s|$)/g, '$1').replace(/(^|\s)\*(?=\s|$)/g, '$1')
}

function restore(s: string): string {
  return s.replace(/\u0000(\d+)\u0000/g, (_, n: string) => String.fromCharCode(Number(n)))
}

/** The plain text a block shows (used by tests and for copying). */
export function blocksToText(blocks: Block[]): string {
  const line = (spans: Span[]) => spans.map((s) => s.text).join('')
  return blocks
    .map((b) => ('items' in b ? b.items.map((it, i) => `${b.kind === 'ol' ? `${i + 1}.` : '•'} ${line(it)}`).join('\n') : line(b.spans)))
    .join('\n\n')
}
