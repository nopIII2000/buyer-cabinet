import { Download, FileClock, Info, Truck } from 'lucide-react'
import { groupShipping, type Presentation } from '../order/model'
import { invoicePath, money, positions, shipping } from '../order/format'

function Shipping({ view }: { view: Presentation }) {
  const groups = groupShipping(view.items)
  return (
    <section className="card shipping" aria-labelledby="shipping-title">
      <h2 id="shipping-title"><Truck size={22} aria-hidden="true" />Сроки отгрузки</h2>
      {view.invoice ? (
        <>
          <p>После оплаты счёта</p>
          <dl>
            {groups.map(({ eta, count }) => (
              <div key={eta ?? 'unknown'}>
                <dt>{eta ? shipping(eta).replace(' после оплаты', '') : 'Уточняется'}</dt>
                <dd>{positions(count)}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : <p>Сообщим сроки после проверки наличия.</p>}
    </section>
  )
}

export function Summary({ view }: { view: Presentation }) {
  const { totalKopecks, matched, invoice, payment } = view
  return (
    <aside className="summary" aria-label="Стоимость, счёт и отгрузка">
      <section className="card cost" aria-labelledby="cost">
        <h2 id="cost">Предварительная стоимость</h2>
        {totalKopecks === null ? (
          <>
            <p className="amount waiting">Рассчитываем</p>
            <p>Сумма появится, когда подберём товары и получим цены поставщиков.</p>
          </>
        ) : (
          <>
            <p className="amount">{money(totalKopecks)}</p>
            <p className="scope">По {matched} подобранным позициям</p>
            <p className="explanation">Стоимость оставшейся позиции пока не включена. Общий итог может измениться после её подбора и согласования.</p>
          </>
        )}

        {invoice ? (
          <div className="invoice">
            <div className="invoice-row">
              <div className="invoice-description">
                <span className="pdf-icon">PDF</span>
                <div>
                  <h3>Счёт № {invoice.number}</h3>
                  <p>На {positions(matched)}</p>
                </div>
              </div>
              {payment === 'unpaid' && <span className="badge amber">Не оплачен</span>}
            </div>
            <a className="primary download" href={invoicePath(invoice.url)} download={invoice.filename}>
              <Download size={19} aria-hidden="true" /> Скачать счёт
            </a>
            <p className="invoice-note"><Info size={16} aria-hidden="true" />Учебный счёт. Не предназначен для оплаты.</p>
          </div>
        ) : (
          <div className="invoice preparing">
            <h3><FileClock size={20} aria-hidden="true" />Счёт готовится</h3>
            <p>Здесь можно будет скачать PDF после расчёта стоимости.</p>
          </div>
        )}
      </section>
      <Shipping view={view} />
    </aside>
  )
}
