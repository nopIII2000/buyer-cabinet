import { useEffect, useRef, useState } from 'react'
import { Building2, ChevronDown, ChevronRight, CircleAlert, LoaderCircle, RotateCcw } from 'lucide-react'
import { loadOrder } from './order/data'
import { currentScenario, presentOrder, readScenario, scenarios, type DemoAction, type Scenario } from './order/model'
import type { Order } from './order/types'
import { Progress } from './components/Progress'
import { Summary } from './components/Summary'
import { Positions } from './components/Positions'
import { OrderDialog, type DialogName } from './components/OrderDialog'

function Header({ scenario, select }: { scenario: Scenario; select: (next: Scenario) => void }) {
  return (
    <header className="topbar">
      <div className="container topbar-inner">
        <div className="identity">
          <div className="brand"><img src={import.meta.env.BASE_URL + 'line.svg'} alt="" />Линия</div>
          <span>Кабинет покупателя</span>
        </div>
        <div className="demo">
          <label htmlFor="scenario">Демосценарий</label>
          <div className="scenario-picker">
            <select id="scenario" value={scenario}
              onChange={event => select(event.target.value as Scenario)}>
              {Object.entries(scenarios).map(([id, label]) =>
                <option key={id} value={id}>{label}</option>)}
            </select>
            <span aria-hidden="true">{scenarios[scenario]}</span>
            <ChevronDown size={16} aria-hidden="true" />
          </div>
          <button type="button" className="reset" title="Сбросить демо" aria-label="Сбросить демо"
            onClick={() => select('matching')}>
            <RotateCcw size={17} aria-hidden="true" />
            <span>Сбросить демо</span>
          </button>
        </div>
      </div>
    </header>
  )
}

function OrderPage({ order, scenario, onAction, action }: {
  order: Order
  scenario: Scenario
  action: DemoAction | null
  onAction: (action: DemoAction) => void
}) {
  const view = presentOrder(order, scenario)
  const [dialog, setDialog] = useState<DialogName | null>(null)
  const statusRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    document.title = `Заявка № ${order.number} · Линия`
  }, [order.number])

  useEffect(() => {
    if (action) statusRef.current?.focus()
  }, [action])

  return (
    <main className="container">
      <div className="title-row">
        <h1>Заявка № {order.number}</h1>
        <div className="buyer">
          <Building2 size={19} aria-hidden="true" />
          <span>{order.payer.name}</span>
          <button type="button" className="link" onClick={() => setDialog('payer')} aria-haspopup="dialog">
            Реквизиты <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="layout">
        <Progress view={view} open={setDialog} action={action} statusRef={statusRef} />
        <Summary view={view} />
        <Positions view={view} />
      </div>

      {dialog && (
        <OrderDialog name={dialog} payer={order.payer} view={view}
          close={() => setDialog(null)}
          submit={result => {
            setDialog(null)
            onAction(result)
          }} />
      )}
    </main>
  )
}

type LoadState = { status: 'loading' | 'error' } | { status: 'ready'; order: Order }

export function App() {
  const [data, setData] = useState<LoadState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [demo, setDemo] = useState(() => ({ start: readScenario(location.search), revision: 0 }))
  const [action, setAction] = useState<DemoAction | null>(null)
  const scenario = currentScenario(demo.start, action)

  useEffect(() => {
    const controller = new AbortController()
    loadOrder(controller.signal).then(order => {
      if (!controller.signal.aborted) setData({ status: 'ready', order })
    }).catch(() => {
      if (!controller.signal.aborted) setData({ status: 'error' })
    })
    return () => controller.abort()
  }, [attempt])

  useEffect(() => {
    function restore() {
      setAction(null)
      setDemo(prev => ({ start: readScenario(location.search), revision: prev.revision + 1 }))
    }
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])

  function select(start: Scenario) {
    const url = new URL(location.href)
    url.searchParams.set('scenario', start)
    if (url.href !== location.href) history.pushState(null, '', url)
    setAction(null)
    // Новая демонстрация сбрасывает локальные фильтры, включая повторный выбор matching.
    setDemo(prev => ({ start, revision: prev.revision + 1 }))
  }

  return (
    <>
      <Header scenario={scenario} select={select} />
      {data.status === 'ready' ? (
        <OrderPage key={demo.revision} order={data.order} scenario={scenario}
          onAction={setAction} action={action} />
      ) : (
        <main className="container">
          {data.status === 'loading' ? (
            <div className="placeholder" role="status">
              <LoaderCircle className="spinner" aria-hidden="true" /> Загружаем заявку…
            </div>
          ) : (
            <div className="card placeholder" role="alert">
              <CircleAlert aria-hidden="true" />
              <h1>Не удалось загрузить заявку</h1>
              <p>Проверьте соединение и попробуйте ещё раз.</p>
              <button className="primary" onClick={() => {
                setData({ status: 'loading' })
                setAttempt(attempt + 1)
              }}>Повторить попытку</button>
            </div>
          )}
        </main>
      )}
    </>
  )
}
