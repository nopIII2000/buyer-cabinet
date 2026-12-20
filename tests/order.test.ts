import { readFileSync } from 'node:fs'
import { parse } from 'csv-parse/sync'
import { describe, expect, it } from 'vitest'
import raw from '../order.json'
import { parseOrder } from '../src/order/data'
import { money } from '../src/order/format'
import { findItems, groupShipping, presentOrder, readScenario, summarize } from '../src/order/model'

const order = parseOrder(raw)

describe('Учебная заявка', () => {
  it('содержит 10 строк, из которых 9 подобраны', () => {
    expect(order.number).toBe('853933')
    expect(order.payer).toMatchObject({ inn: '0000000000', kpp: '000000000' })
    expect(summarize(order.items)).toEqual({ total: 10, matched: 9, pending: 1, totalKopecks: 13_178_600 })
    expect(groupShipping(order.items)).toEqual([
      { eta: '2-3 рабочих дня после оплаты', count: 7 },
      { eta: '5-7 рабочих дней после оплаты', count: 2 },
      { eta: null, count: 1 },
    ])
  })

  it('совпадает с CSV во всех полях, включая запятые в названиях и пустые значения', () => {
    const rows = parse(readFileSync('positions.csv'), { columns: true, bom: true, skip_empty_lines: true })
    const expected = order.items.map(item => Object.fromEntries(
      Object.entries(item).map(([field, value]) => [field, String(value ?? '')]),
    ))
    expect(rows).toEqual(expected)
  })

  it('проверяет арифметику каждой строки и полный итог в копейках', () => {
    let sum = 0
    for (const item of order.items) {
      if (item.status === 'matched') {
        expect(Number.isSafeInteger(item.unitPriceKopecks)).toBe(true)
        expect(item.quantity * item.unitPriceKopecks).toBe(item.lineTotalKopecks)
        sum += item.lineTotalKopecks
      }
    }
    expect(sum).toBe(13_178_600)
    expect(sum).toBe(order.totalKopecks)
  })

  it.each(['totalKopecks', 'processedCount', 'totalCount'] as const)('отвергает расхождение в %s', key => {
    expect(() => parseOrder({ ...order, [key]: order[key] + 1 })).toThrow()
  })

  it('обнаруживает ошибку цены, нулевую заглушку и числовой ИНН', () => {
    const bad = structuredClone(raw)
    bad.items[0].unitPriceKopecks = 100
    expect(() => parseOrder(bad)).toThrow('строке 1')
    bad.items[0] = raw.items[0]
    bad.items[9].lineTotalKopecks = 0
    expect(() => parseOrder(bad)).toThrow()
    expect(() => parseOrder({ ...order, payer: { ...order.payer, inn: 0 } })).toThrow()
  })

  it('оставляет неизвестную стоимость и предложение пустыми', () => {
    const pending = order.items.filter(item => item.status === 'pending')
    expect(pending).toEqual([{
      id: 10, clientName: 'Тройник DN160/110 45°', quantity: 4, unit: 'шт.',
      status: 'pending', unitPriceKopecks: null, lineTotalKopecks: null,
      supplierSku: null, supplierName: null, shippingEta: null,
    }])
    expect(summarize(pending).totalKopecks).toBeNull()
  })

  it('выводит рубли и сохраняет дробную часть при наличии копеек', () => {
    expect(money(13_178_600)).toMatch(/^131\s786\s₽$/)
    expect(money(100_005)).toMatch(/^1\s000,05\s₽$/)
    expect(money(120)).toMatch(/^1,20\s₽$/)
  })
})

describe('Сценарии', () => {
  it('до подбора нет ни одного предложения, суммы или счёта', () => {
    const view = presentOrder(order, 'received')
    expect(view).toMatchObject({ total: 10, pending: 10, matched: 0, invoice: null, payment: null, totalKopecks: null })
    view.items.forEach((item, index) => {
      expect(item).toMatchObject({
        status: 'pending', clientName: raw.items[index].clientName, quantity: raw.items[index].quantity,
        supplierName: null, supplierSku: null, unitPriceKopecks: null, lineTotalKopecks: null, shippingEta: null,
      })
    })
  })

  it.each(['matching', 'clarification', 'review', 'confirmed'] as const)('%s сохраняет частичный состав и оплату', scenario => {
    const view = presentOrder(order, scenario)
    expect(view).toMatchObject({ matched: 9, pending: 1, payment: 'unpaid', totalKopecks: 13_178_600 })
    expect(view.invoice?.filename).toBe('invoice-demo.pdf')
    expect(view.items[9]).toMatchObject({ status: 'pending', id: 10, lineTotalKopecks: null })
  })

  it('переключения и поиск не меняют исходные данные', () => {
    const original = structuredClone(order)
    for (const scenario of ['received', 'matching', 'clarification', 'review', 'confirmed'] as const) {
      const view = presentOrder(order, scenario)
      findItems(view.items, 'matched', 'труба')
    }
    expect(order).toEqual(original)
  })

  it('обрабатывает прямые ссылки и неизвестные значения', () => {
    expect(readScenario('?x=1&scenario=review')).toBe('review')
    for (const key of ['', '?scenario=', '?scenario=unknown', '?scenario=toString']) {
      expect(readScenario(key)).toBe('matching')
    }
  })
})

describe('Поиск и фильтрация', () => {
  it.each(['НПВХ для наружной', 'sinIKon', ' DEMO-001 '])('находит первую строку по запросу %s', query => {
    expect(findItems(order.items, 'all', query).map(item => item.id)).toEqual([1])
  })

  it('сочетает фильтры с поиском без пересчёта итога', () => {
    const view = presentOrder(order, 'matching')
    expect(findItems(view.items, 'pending', 'тройник')).toEqual([order.items[9]])
    expect(findItems(view.items, 'matched', 'тройник')).toEqual([order.items[4]])
    expect(findItems(view.items, 'pending', 'DEMO')).toEqual([])
    expect(findItems(view.items, 'matched', '')).toHaveLength(9)
    expect(summarize(view.items).totalKopecks).toBe(13_178_600)
  })
})
