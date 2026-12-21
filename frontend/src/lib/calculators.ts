/** Sums behind the price and savings calculators (kept apart from the pages so they can be tested). */

interface CalcProduct {
  slug: string
  name: string
  icon: string | null
}
export interface PriceItem {
  product: CalcProduct
  base: number
  period: 'once' | 'month' | 'year'
  units: { label: string; price: number; included: number; max: number }[]
  extras: { label: string; price: number }[]
}
export interface SavingsTask {
  label: string
  product: CalcProduct | null
  hours: number
  percent: number
}

export const money = (n: number) => `LKR ${new Intl.NumberFormat('en-LK', { maximumFractionDigits: 0 }).format(n)}`

/** Round to three leading digits, so an estimate never looks like an exact price. */
export function roundPrice(n: number): number {
  if (n < 1000) return Math.round(n)
  const step = 10 ** (Math.floor(Math.log10(n)) - 2)
  return Math.round(n / step) * step
}

/** Starting price + everything above the included amounts + chosen extras, as a range. */
export function estimate(item: PriceItem, amounts: number[], extras: number[], rangePercent: number): { low: number; high: number } {
  const total =
    item.base +
    item.units.reduce((sum, u, i) => sum + Math.max(0, (amounts[i] ?? 0) - u.included) * u.price, 0) +
    extras.reduce((sum, i) => sum + (item.extras[i]?.price ?? 0), 0)
  return { low: rangePercent ? roundPrice(total * (1 - rangePercent / 100)) : total, high: rangePercent ? roundPrice(total * (1 + rangePercent / 100)) : total }
}

/** Hours saved per month, and money saved per year. */
export function savings(tasks: SavingsTask[], hours: number[], hourlyCost: number): { hours: number; year: number } {
  const saved = tasks.reduce((sum, t, i) => sum + ((hours[i] ?? 0) * t.percent) / 100, 0)
  return { hours: saved, year: saved * hourlyCost * 12 }
}
