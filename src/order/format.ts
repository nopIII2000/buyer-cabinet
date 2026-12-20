const rubles = new Intl.NumberFormat('ru-RU', {
  style: 'currency', currency: 'RUB', minimumFractionDigits: 0,
})
const withKopecks = new Intl.NumberFormat('ru-RU', {
  style: 'currency', currency: 'RUB',
})

export function money(kopecks: number) {
  return (kopecks % 100 ? withKopecks : rubles).format(kopecks / 100)
}

const plurals = new Intl.PluralRules('ru')
export function positions(count: number) {
  const form = plurals.select(count)
  const word = form === 'one' ? 'позиция' : form === 'few' ? 'позиции' : 'позиций'
  return `${count} ${word}`
}

export function shipping(eta: string) {
  return eta.replace(/(\d)-(\d)/, '$1–$2')
}

export function invoicePath(url: string) {
  return import.meta.env.BASE_URL + url.replace(/^\/+/, '')
}
