import orderUrl from '../../order.json?url'
import type { Item, Order } from './types'
import { summarize } from './model'

function check(test: unknown, message: string): asserts test {
  if (!test) throw new Error(message)
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function string(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function amount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

function validateItem(item: unknown): asserts item is Item {
  check(record(item) && amount(item.id) && item.id > 0 &&
    string(item.clientName) && string(item.unit) &&
    amount(item.quantity) && item.quantity > 0, 'Ошибка в позиции заявки')
  const { status, supplierName, supplierSku, unitPriceKopecks, lineTotalKopecks, shippingEta } = item
  if (status === 'pending') {
    check([supplierName, supplierSku, unitPriceKopecks, lineTotalKopecks, shippingEta]
      .every(field => field === null), 'В неподобранной позиции уже есть предложение')
    return
  }
  check(status === 'matched' && string(supplierName) && string(supplierSku) &&
    (shippingEta === null || string(shippingEta)) &&
    amount(unitPriceKopecks) && amount(lineTotalKopecks), 'Ошибка в предложении')
  check(item.quantity * unitPriceKopecks === lineTotalKopecks,
    `Неверная сумма в строке ${item.id}`)
}

function validateOrder(data: unknown): asserts data is Order {
  check(record(data) && string(data.number) && data.currency === 'RUB' &&
    data.paymentStatus === 'unpaid' && string(data.processingNote), 'Ошибка в данных заявки')
  const { payer, invoice, items } = data
  check(record(payer) && payer.isFictional === true &&
    [payer.name, payer.inn, payer.kpp, payer.email, payer.address, payer.note].every(string),
    'Ошибка в реквизитах')
  check(record(invoice) && invoice.isTraining === true && string(invoice.number) &&
    string(invoice.note) && string(invoice.filename) && /^[\w-]+\.pdf$/.test(invoice.filename) &&
    invoice.url === '/materials/' + invoice.filename, 'Ошибка в данных счёта')
  check(Array.isArray(items) && items.length > 0, 'Нет позиций заявки')
  items.forEach(validateItem)
  check(new Set(items.map(item => item.id)).size === items.length, 'Повтор номера строки')
  const { totalKopecks, matched, total } = summarize(items)
  check(total === data.totalCount && matched === data.processedCount, 'Не сходится число позиций')
  check(amount(totalKopecks) && totalKopecks === data.totalKopecks, 'Не сходится итог заявки')
}

export function parseOrder(data: unknown) {
  validateOrder(data)
  return data
}

export async function loadOrder(signal: AbortSignal) {
  const response = await fetch(orderUrl, { signal })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return parseOrder(await response.json())
}
