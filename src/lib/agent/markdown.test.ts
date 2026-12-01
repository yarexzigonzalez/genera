import { describe, expect, it } from 'vitest'
import { blocksToText, parseInline, parseMarkdown } from './markdown'

const text = (md: string) => blocksToText(parseMarkdown(md))

describe('parseMarkdown', () => {
  it('turns a typical model reply into paragraphs and lists with no raw symbols', () => {
    const md = `## What to fix first

**Venmo** is still on Jordan's phone.

- Ask **Jordan** to add the treasurer
* Move the *recovery* email to the club Gmail
1. Open Accounts
2) Pick Venmo

---
### Why`
    const blocks = parseMarkdown(md)
    expect(blocks.map((b) => b.kind)).toEqual(['heading', 'p', 'ul', 'ol', 'heading'])
    expect(blocks[1]).toEqual({ kind: 'p', spans: [{ text: 'Venmo', bold: true }, { text: " is still on Jordan's phone." }] })
    const out = text(md)
    expect(out).not.toMatch(/\*|#|---/)
    expect(out).toContain('• Move the recovery email to the club Gmail')
    expect(out).toContain('2. Pick Venmo')
  })

  it('splits long paragraphs at sentence ends', () => {
    const long = Array.from({ length: 8 }, (_, i) => `This is sentence number ${i + 1} about handing over the club Instagram.`).join(' ')
    const paras = parseMarkdown(long)
    expect(paras.length).toBeGreaterThan(1)
    expect(paras.every((p) => p.kind === 'p' && p.spans.map((s) => s.text).join('').length <= 280)).toBe(true)
    expect(text(long).replace(/\n\n/g, ' ')).toBe(long)
  })

  it('turns tables into bullets and drops <br>, fences, quotes, and checkboxes', () => {
    const md = `| Account | Owner |
|---|---|
| Venmo | Jordan<br>(graduated) |
| Gmail | Sam |

\`\`\`
> Keep the **club** email current
- [ ] Back up Discord`
    const blocks = parseMarkdown(md)
    expect(blocks[0]).toMatchObject({ kind: 'ul' })
    const out = text(md)
    expect(out).toContain('• Venmo; Owner: Jordan')
    expect(out).toContain('• Gmail; Owner: Sam')
    expect(out).toContain('Keep the club email current')
    expect(out).toContain('• Back up Discord')
    expect(out).not.toMatch(/[|`>]|<br>|\[ \]/)
  })

  it('keeps indented continuation lines in the same bullet', () => {
    expect(text('- Ask Leo to hand over\n  the Instagram login\n- Then confirm')).toBe('• Ask Leo to hand over the Instagram login\n• Then confirm')
  })

  it('leaves the built-in fallback text intact', () => {
    expect(text("Here's what to do first:\n- [high] Confirm who owns Venmo")).toBe("Here's what to do first:\n\n• [high] Confirm who owns Venmo")
  })
})

describe('parseInline', () => {
  it('handles bold, italic, code, and links (text only)', () => {
    expect(parseInline('Open **Settings → Security**, then `Two-step`, see [the guide](https://evil.example).')).toEqual([
      { text: 'Open ' },
      { text: 'Settings → Security', bold: true },
      { text: ', then ' },
      { text: 'Two-step', code: true },
      { text: ', see the guide.' },
    ])
    expect(parseInline('_only_ the *treasurer*')).toEqual([{ text: 'only', italic: true }, { text: ' the ' }, { text: 'treasurer', italic: true }])
  })

  it('removes stray markers but keeps ordinary symbols', () => {
    expect(parseInline('**Unclosed bold and # stray').map((s) => s.text).join('')).toBe('Unclosed bold and  stray')
    expect(parseInline('snake_case_name and 5 * 3 and #1 and C#').map((s) => s.text).join('')).toBe('snake_case_name and 5  3 and #1 and C#')
    expect(parseInline('a literal \\*star\\*').map((s) => s.text).join('')).toBe('a literal *star*')
  })
})
