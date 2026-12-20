import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { Copy, X } from 'lucide-react'
import { money, positions } from '../order/format'
import { question, type DemoAction, type Presentation } from '../order/model'
import type { Payer } from '../order/types'

const titles = {
  payer: 'Реквизиты покупателя',
  answer: 'Уточнение по позиции № 10',
  approve: 'Согласовать предложение?',
  change: 'Запросить изменения',
}

export type DialogName = keyof typeof titles

function PayerDetails({ payer }: { payer: Payer }) {
  const [message, setMessage] = useState('')
  const fields = [
    ['Организация', payer.name], ['ИНН', payer.inn], ['КПП', payer.kpp],
    ['Адрес', payer.address], ['Email', payer.email],
  ]
  async function copy() {
    try {
      await navigator.clipboard.writeText(fields.map(parts => parts.join('  ')).join('\n'))
      setMessage('Реквизиты скопированы')
    } catch {
      setMessage('Нет доступа к буферу обмена. Выделите и скопируйте реквизиты вручную.')
    }
  }
  return (
    <>
      <dl className="fields">
        {fields.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
      </dl>
      <p className="notice">{payer.note}</p>
      <button className="secondary" onClick={copy}><Copy size={17} aria-hidden="true" />Скопировать реквизиты</button>
      <p className="feedback" role="status">{message}</p>
    </>
  )
}

interface Props {
  name: DialogName
  payer: Payer
  view: Presentation
  close: () => void
  submit: (result: DemoAction) => void
}

export function OrderDialog({ name, payer, view, close, submit }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const [answer, setAnswer] = useState('')
  const [comment, setComment] = useState('')
  const count = positions(view.matched)

  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (name === 'approve') submit({ kind: name })
    if (name === 'answer' && answer) submit({ kind: name, allowAlternative: answer === 'yes' })
    if (name === 'change' && comment.trim()) submit({ kind: name, comment: comment.trim() })
  }

  return (
    <dialog aria-labelledby="dialog-title" ref={ref} onCancel={close}>
      <div className="dialog-heading">
        <h2 id="dialog-title">{titles[name]}</h2>
        <button className="icon-btn" type="button" onClick={close} aria-label="Закрыть">
          <X size={21} aria-hidden="true" />
        </button>
      </div>
      {name === 'payer' ? <PayerDetails payer={payer} /> : (
        <form onSubmit={handleSubmit}>
          {name === 'approve' && view.totalKopecks !== null && (
            <>
              <p>Вы согласуете <strong>{count}</strong> на сумму <strong>{money(view.totalKopecks)}</strong>.</p>
              <p>Позиция № 10 «Тройник DN160/110 45°» не входит в предложение. Продолжим подбирать её отдельно.</p>
              <p>Согласование не меняет статус оплаты.</p>
            </>
          )}
          {name === 'answer' && (
            <fieldset>
              <legend>{question}</legend>
              {[['yes', 'Да, предложите аналог'], ['no', 'Нужна только исходная позиция']].map(([value, label]) => (
                <label key={value} className="radio">
                  <input type="radio" name="answer" required value={value}
                    onChange={() => setAnswer(value)} />{label}
                </label>
              ))}
              <p>Товар и цену нужно будет согласовать отдельно.</p>
            </fieldset>
          )}
          {name === 'change' && (
            <label className="comment">Что изменить в предложении?
              <textarea required maxLength={1500} placeholder="Ваш комментарий"
                value={comment} onChange={event => setComment(event.target.value)} />
            </label>
          )}
          <p className="notice">Это демо. Действие останется только в памяти этой вкладки до перезагрузки или смены сценария. Данные никуда не отправляются.</p>
          <div className="actions">
            <button type="button" className="secondary" onClick={close}>Отмена</button>
            <button className="primary" type="submit"
              disabled={name === 'change' && !comment.trim() || name === 'answer' && !answer}>
              {name === 'approve' ? `Согласовать ${count}` : name === 'answer' ? 'Отправить ответ' : 'Отправить запрос'}
            </button>
          </div>
        </form>
      )}
    </dialog>
  )
}
