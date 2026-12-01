import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { RichText } from './AgentPanel'

describe('RichText', () => {
  it('renders model markdown as clean HTML with no raw symbols', () => {
    const html = renderToStaticMarkup(<RichText text={'## Next steps\n**Venmo** first.\n\n- Ask *Jordan*\n- Check `Settings`\n1. Open Accounts'} />)
    expect(html).toContain('<strong class="font-semibold text-fg">Venmo</strong>')
    expect(html).toMatch(/<ul[^>]*><li>Ask <em>Jordan<\/em><\/li><li>Check <code[^>]*>Settings<\/code><\/li><\/ul>/)
    expect(html).toMatch(/<ol[^>]*><li>Open Accounts<\/li><\/ol>/)
    expect(html.replace(/<[^>]+>/g, '')).not.toMatch(/\*|#/)
  })

  it('escapes HTML the model sends', () => {
    expect(renderToStaticMarkup(<RichText text={'<img src=x onerror=alert(1)> hi'} />)).toContain('&lt;img')
  })
})
