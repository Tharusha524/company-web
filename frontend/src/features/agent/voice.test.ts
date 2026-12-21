import { describe, expect, it } from 'vitest'
import { pickVoice, sentences, speechText } from './voice'

const voice = (name: string, lang: string, localService = true) =>
  ({ name, lang, localService }) as SpeechSynthesisVoice

describe('agent voice', () => {
  it('does not read web addresses or formatting aloud', () => {
    expect(speechText('See **our ERP** at /products/erp or https://dio.lk/pricing.')).toBe('See our ERP at or.')
    expect(speechText('- Stock\n- Sales (/book-a-demo)')).toBe('Stock\nSales')
  })

  it('splits long answers into short sentences', () => {
    expect(sentences('Hello there. How are you? Fine!')).toEqual(['Hello there.', 'How are you?', 'Fine!'])
    const long = 'word '.repeat(80).trim() + '.'
    const parts = sentences(long)
    expect(parts.length).toBeGreaterThan(1)
    expect(parts.every((p) => p.length <= 180)).toBe(true)
    expect(parts.join(' ')).toBe(long)
  })

  it('needs a Sinhala voice for Sinhala answers and prefers natural English voices', () => {
    const voices = [
      voice('Microsoft David', 'en-US'),
      voice('Google UK English Female', 'en-GB', false),
      voice('Microsoft Thilini Online (Natural)', 'si-LK', false),
    ]
    expect(pickVoice(voices, 'We build ERP.')?.name).toBe('Google UK English Female')
    expect(pickVoice(voices, 'අපි ERP හදනවා.')?.lang).toBe('si-LK')
    expect(pickVoice(voices.slice(0, 2), 'අපි ERP හදනවා.')).toBeNull()
  })
})
