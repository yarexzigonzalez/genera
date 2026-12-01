// Checks the brand colors in src/index.css against WCAG AA (4.5:1 for normal text).
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('./index.css', import.meta.url), 'utf8')
const token = (name: string): string => {
  const m = css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-fA-F]{6})`))
  if (!m) throw new Error(`missing --color-${name}`)
  return m[1]
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const TEXT = ['fg', 'soft', 'muted', 'accent', 'danger', 'warn', 'ok']
const BACKGROUNDS = ['ink', 'surface', 'raised', 'brand'] // brand = the green end of the page gradient

describe('brand colors meet WCAG AA', () => {
  for (const text of TEXT) {
    for (const bg of BACKGROUNDS) {
      it(`${text} on ${bg}`, () => {
        expect(contrast(token(text), token(bg))).toBeGreaterThanOrEqual(4.5)
      })
    }
  }

  it('dark text on accent buttons', () => {
    expect(contrast(token('ink'), token('accent'))).toBeGreaterThanOrEqual(4.5)
    expect(contrast(token('ink'), token('accent-hi'))).toBeGreaterThanOrEqual(4.5)
  })

  it('uses the brand greens', () => {
    expect(token('brand').toLowerCase()).toBe('#1d3b23')
    expect(token('accent').toLowerCase()).toBe('#a0c68e')
  })
})
