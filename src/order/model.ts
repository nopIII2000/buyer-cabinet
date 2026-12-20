import type { Item, Order } from './types'

export const scenarios = {
  received: 'Заявка получена',
  matching: 'Подбираем товары',
  clarification: 'Нужно уточнение',
  review: 'Предложение на согласовании',
  confirmed: 'Предложение согласовано',
}

export type Scenario = keyof typeof scenarios
export type Filter = 'all' | Item['status']

export const question = 'Можно ли предложить аналог тройника DN160/110 45° с такими же присоединительными размерами и углом?'

export type DemoAction =
  | { kind: 'answer'; allowAlternative: boolean }
  | { kind: 'approve' }
  | { kind: 'change'; comment: string }

export function currentScenario(start: Scenario, action: DemoAction | null): Scenario {
  if (!action) return start
  return action.kind === 'approve' ? 'confirmed' : 'matching'
}

export function readScenario(search: string): Scenario {
  const value = new URLSearchParams(search).get('scenario')
  return value && Object.hasOwn(scenarios, value) ? value as Scenario : 'matching'
}

export function summarize(items: Item[]) {
  let totalKopecks: number | null = null
  let matched = 0
  for (const item of items) {
    if (item.status === 'matched') {
      matched++
      totalKopecks = (totalKopecks ?? 0) + item.lineTotalKopecks
    }
  }
  return { matched, pending: items.length - matched, total: items.length, totalKopecks }
}

function asRequested({ id, clientName, quantity, unit }: Item): Item {
  return {
    id, clientName, quantity, unit,
    status: 'pending',
    supplierName: null,
    supplierSku: null,
    unitPriceKopecks: null,
    lineTotalKopecks: null,
    shippingEta: null,
  }
}

export function presentOrder(order: Order, scenario: Scenario) {
  const initial = scenario === 'received'
  const items = initial ? order.items.map(asRequested) : order.items
  return {
    scenario,
    items,
    ...summarize(items),
    invoice: initial ? null : order.invoice,
    payment: initial ? null : order.paymentStatus,
  }
}

export type Presentation = ReturnType<typeof presentOrder>

export function findItems(items: Item[], filter: Filter, query: string) {
  const term = query.trim().toLocaleLowerCase('ru')
  return items.filter(item =>
    (filter === 'all' || filter === item.status) &&
    [item.clientName, item.supplierName, item.supplierSku]
      .some(field => field?.toLocaleLowerCase('ru').includes(term)),
  )
}

export function groupShipping(items: Item[]) {
  const counts = new Map<string | null, number>()
  for (const { shippingEta } of items) {
    counts.set(shippingEta, (counts.get(shippingEta) ?? 0) + 1)
  }
  return Array.from(counts, ([eta, count]) => ({ eta, count }))
}
