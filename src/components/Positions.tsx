import { useRef, useState } from 'react'
import { Check, Clock3, Search, SearchX, X } from 'lucide-react'
import { findItems, type Filter, type Presentation } from '../order/model'
import { money, shipping } from '../order/format'
import type { Item } from '../order/types'

const filters = [
  { id: 'all', label: 'Все' },
  { id: 'matched', label: 'Подобрано' },
  { id: 'pending', label: 'Ожидает подбора' },
] as const

function ItemRow({ item, initial }: { item: Item; initial: boolean }) {
  const { id, quantity, unit, clientName, supplierName, supplierSku, shippingEta, status } = item
  const matched = status === 'matched'
  return (
    <tr>
      <td className="number"><span className="mobile">№ </span>{id}</td>
      <th scope="row">
        <div className="names">
          <span className="caption">В вашей заявке</span>
          <span className="client-name">{clientName}</span>
          <span className="caption green">Предлагаем</span>
          <span className="product">{supplierName ?? (initial ? 'Подбор ещё не начат' : 'Подбираем товар')}</span>
          <div className="product-meta">
            {supplierSku && <span>Арт. {supplierSku}</span>}
            {matched ? (
              <span className="badge success"><Check size={15} aria-hidden="true" />Подобрано</span>
            ) : (
              <span className="badge amber"><Clock3 size={14} aria-hidden="true" />Ожидает подбора</span>
            )}
          </div>
        </div>
      </th>
      <td className="quantity"><span className="mobile">Кол-во</span>{quantity} {unit}</td>
      <td className="price">
        <span className="mobile">Цена за ед.</span>
        {matched ? money(item.unitPriceKopecks) : <span className="unknown">Уточняется</span>}
      </td>
      <td className="line-total">
        <span className="mobile">Сумма</span>
        {matched ? money(item.lineTotalKopecks) : <span className="unknown">Не включена в итог</span>}
      </td>
      <td className="eta">
        <span className="mobile">Отгрузка</span>
        {shippingEta ? shipping(shippingEta) : <span className="unknown">Уточняется</span>}
      </td>
    </tr>
  )
}

export function Positions({ view }: { view: Presentation }) {
  const search = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const visible = findItems(view.items, filter, query)
  const filtered = query.trim() !== '' || filter !== 'all'
  function clearSearch() {
    setQuery('')
    search.current?.focus()
  }
  function clear() {
    setFilter('all')
    clearSearch()
  }

  return (
    <section className="card positions" aria-labelledby="positions">
      <div className="toolbar">
        <div className="toolbar-heading">
          <h2 id="positions">Позиции заявки</h2>
          <div className="search">
            <Search size={18} aria-hidden="true" />
            <input ref={search} type="search" placeholder="Поиск по названию или артикулу"
              aria-label="Поиск по названию или артикулу" value={query}
              onChange={event => setQuery(event.target.value)} />
            {query && (
              <button className="icon-btn" type="button" aria-label="Очистить поиск"
                onClick={clearSearch}><X size={16} aria-hidden="true" /></button>
            )}
          </div>
        </div>
        <div className="filter-line">
          <div className="filters" role="group" aria-label="Фильтр по состоянию подбора">
            {filters.map(({ id, label }) => (
              <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>
                {label} <span>{id === 'all' ? view.total : view[id]}</span>
              </button>
            ))}
          </div>
          <div className={filtered ? 'results' : 'sr-only'} role="status">Найдено {visible.length} из {view.total}</div>
        </div>
      </div>
      {visible.length ? (
        <table aria-labelledby="positions">
          <thead>
            <tr>
              <th scope="col" className="number">№</th>
              <th scope="col">Наименование</th>
              <th scope="col" className="quantity">Кол-во</th>
              <th scope="col" className="price">Цена за ед.</th>
              <th scope="col" className="line-total">Сумма</th>
              <th scope="col" className="eta">Отгрузка</th>
            </tr>
          </thead>
          <tbody>
            {visible.map(item => <ItemRow key={item.id} item={item} initial={view.scenario === 'received'} />)}
          </tbody>
        </table>
      ) : (
        <div className="placeholder">
          <SearchX size={32} aria-hidden="true" />
          <h3>Позиции не найдены</h3>
          <p>Проверьте название, артикул или выбранный фильтр.</p>
          <button className="secondary" onClick={clear}>Сбросить фильтры</button>
        </div>
      )}
    </section>
  )
}
