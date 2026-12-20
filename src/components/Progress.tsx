import type { Ref } from 'react'
import { Check, CircleCheck, MessageCircleQuestion } from 'lucide-react'
import { question, scenarios, type DemoAction, type Presentation, type Scenario } from '../order/model'
import { positions } from '../order/format'
import type { DialogName } from './OrderDialog'

const steps = ['Получена', 'Подбор товаров', 'Согласование', 'Согласовано']
const stepIndex = { received: 0, matching: 1, clarification: 1, review: 2, confirmed: 3 }

function Steps({ scenario }: { scenario: Scenario }) {
  const active = stepIndex[scenario]
  return (
    <ol className="steps" aria-label="Этапы обработки предложения">
      {steps.map((label, index) => {
        const done = index < active || scenario === 'confirmed'
        return (
          <li key={label} aria-current={index === active ? 'step' : undefined}
            className={done ? 'done' : index === active ? 'active' : ''}>
            <span className="marker" aria-hidden="true">
              {done ? <Check size={15} strokeWidth={3} /> : index + 1}
            </span>
            <span>{done && <span className="sr-only">Пройден этап. </span>}{label}</span>
          </li>
        )
      })}
    </ol>
  )
}

function details({ scenario, matched }: Presentation, action: DemoAction | null) {
  switch (scenario) {
    case 'received':
      return 'Получили список позиций. Дальше подберём товары у поставщиков и проверим наличие.'
    case 'matching':
      if (action?.kind === 'change') return 'Вы запросили изменения. Пересмотрим подбор с учётом комментария и вернём предложение на согласование.'
      if (action?.kind === 'answer') return action.allowAlternative
        ? 'Вы разрешили предложить аналог. Подберём его и отправим товар и цену на отдельное согласование.'
        : 'Учли ваш ответ. Продолжим искать только исходный тройник DN160/110 45° и уточним цену и срок отгрузки.'
      return 'Уточняем цену и срок отгрузки тройника DN160/110 45°. Затем отправим предложение на согласование.'
    case 'clarification':
      return question
    case 'review':
      return `Проверьте частичное предложение на ${positions(matched)}. Позиция № 10 (тройник DN160/110 45°) остаётся в подборе.`
    case 'confirmed':
      return `Вы согласовали только ${positions(matched)}. Тройник DN160/110 45° подбираем отдельно. Предложим его на согласование, когда уточним цену и срок.`
  }
}

interface Props {
  view: Presentation
  open: (dialog: DialogName) => void
  action: DemoAction | null
  statusRef: Ref<HTMLHeadingElement>
}

export function Progress({ view, open, action, statusRef }: Props) {
  const { matched, total, scenario } = view
  return (
    <section className={`card progress ${scenario}`} aria-labelledby="status">
      <div className="progress-body">
        <div className="progress-copy">
          <h2 id="status" ref={statusRef} tabIndex={-1}>
            <span className="status-light" />{scenarios[scenario]}
          </h2>
          <p aria-live="polite">{details(view, action)}</p>
          <div className="meter">
            <div>Подобрано <strong>{matched} из {positions(total)}</strong></div>
            <div className="segments" aria-hidden="true">
              {view.items.map(item => <span key={item.id} className={item.status} />)}
            </div>
          </div>
          {scenario === 'review' ? (
            <div className="actions">
              <button className="primary" aria-haspopup="dialog" onClick={() => open('approve')}>
                Согласовать {positions(matched)}
              </button>
              <button className="secondary" aria-haspopup="dialog" onClick={() => open('change')}>
                Запросить изменения
              </button>
            </div>
          ) : scenario === 'clarification' ? (
            <button className="primary" aria-haspopup="dialog" onClick={() => open('answer')}>
              <MessageCircleQuestion size={18} aria-hidden="true" /> Ответить на вопрос
            </button>
          ) : (
            <div className="no-action">
              <CircleCheck size={18} aria-hidden="true" />
              {scenario === 'confirmed'
                ? 'Учебный счёт оплачивать не нужно'
                : 'Сейчас от вас ничего не требуется'}
            </div>
          )}
        </div>
      </div>
      <Steps scenario={scenario} />
    </section>
  )
}
