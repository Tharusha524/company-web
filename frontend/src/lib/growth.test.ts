import { describe, expect, it } from 'vitest'
import { estimate, roundPrice, savings, type PriceItem } from './calculators'
import { campaignFromLink } from './campaign'

const item: PriceItem = {
  product: { slug: 'pos', name: 'POS', icon: null },
  base: 50000,
  period: 'once',
  units: [{ label: 'Counters', price: 10000, included: 1, max: 20 }],
  extras: [{ label: 'Training', price: 5000 }, { label: 'Printer', price: 20000 }],
}

describe('calculators', () => {
  it('adds only what is above the included amount, plus chosen extras', () => {
    expect(estimate(item, [1], [], 0)).toEqual({ low: 50000, high: 50000 })
    expect(estimate(item, [0], [], 0).low).toBe(50000)
    expect(estimate(item, [4], [0], 0).low).toBe(85000)
  })
  it('shows a rounded range', () => {
    expect(estimate(item, [4], [0], 10)).toEqual({ low: 76500, high: 93500 })
    expect(roundPrice(123456)).toBe(123000)
    expect(roundPrice(0)).toBe(0)
  })
  it('calculates yearly savings', () => {
    expect(savings([{ label: 'a', product: null, hours: 12, percent: 50 }], [20], 500)).toEqual({ hours: 10, year: 60000 })
  })
})

describe('advertising links', () => {
  it('reads utm details and Google/Facebook click links, and ignores normal links', () => {
    expect(campaignFromLink('?utm_source=facebook&utm_campaign=new-year&other=1')).toBe('utm_source=facebook&utm_campaign=new-year')
    expect(campaignFromLink('?gclid=abc')).toBe('utm_source=google&utm_medium=paid')
    expect(campaignFromLink('?fbclid=abc')).toBe('utm_source=facebook&utm_medium=social')
    expect(campaignFromLink('?product=erp')).toBeNull()
  })
})
