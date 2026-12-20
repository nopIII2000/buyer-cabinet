import { readFileSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'

const failures: string[] = []
const amount = /131\s786\s₽/
const originalPdf = readFileSync('invoice-demo.pdf')
const rows = (page: Page) => page.locator('tbody tr')
const scenario = (page: Page) => page.getByLabel('Демосценарий')
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const download = (page: Page) => page.getByRole('link', { name: 'Скачать счёт' })

test.beforeEach(async ({ page }) => {
  failures.length = 0
  page.on('pageerror', error => failures.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error') failures.push(message.text())
  })
})
test.afterEach(() => expect(failures).toEqual([]))

test('основная заявка, файл из подпапки и настоящее скачивание', async ({ page, baseURL }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Заявка № 853933' })).toBeVisible()
  await expect(rows(page)).toHaveCount(10)
  await expect(page.locator('.meter')).toHaveText('Подобрано 9 из 10 позиций')
  await expect(page.locator('.amount')).toHaveText(amount)
  await expect(page.locator('.invoice')).toContainText('DEMO-853933')
  const href = await download(page).evaluate((link: HTMLAnchorElement) => link.href)
  expect(href).toBe(baseURL + 'materials/invoice-demo.pdf')
  const pdf = await page.request.get(href)
  expect(pdf.status()).toBe(200)
  expect(pdf.headers()['content-type']).toContain('application/pdf')
  const bytes = await pdf.body()
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-')
  expect(bytes.equals(originalPdf)).toBe(true)
  const [file] = await Promise.all([page.waitForEvent('download'), download(page).click()])
  expect(file.suggestedFilename()).toBe('invoice-demo.pdf')
  expect(readFileSync(await file.path()).equals(originalPdf)).toBe(true)
  await expect(page.locator('#status')).toHaveText('Подбираем товары')
  await expect(page.locator('.invoice')).toContainText('Не оплачен')
})

test('выбор раннего этапа, история браузера и неизвестная ссылка', async ({ page }) => {
  await page.goto('?scenario=other')
  await expect(page.locator('#status')).toHaveText('Подбираем товары')
  await scenario(page).focus()
  await page.keyboard.press('Home')
  await expect(page).toHaveURL(/scenario=received/)
  await expect(page.locator('#status')).toHaveText('Заявка получена')
  await expect(page.locator('.meter')).toContainText('0 из 10')
  await expect(rows(page)).toHaveCount(10)
  await expect(page.locator('main')).not.toContainText(/₽|DEMO|Не оплачен/)
  await expect(page.locator('.invoice')).toContainText('Счёт готовится')
  await expect(download(page)).toHaveCount(0)
  await scenario(page).selectOption('confirmed')
  await expect(page.locator('#status')).toHaveText('Предложение согласовано')
  await page.goBack()
  await expect(page.locator('#status')).toHaveText('Заявка получена')
})

for (const allow of [true, false]) {
  test(`уточнение, ответ ${allow ? 'да' : 'нет'} и перезагрузка`, async ({ page }) => {
    await page.goto('?scenario=clarification')
    const open = button(page, 'Ответить на вопрос')
    await open.focus()
    await page.keyboard.press('Enter')
    const radios = page.getByRole('radio')
    await expect(radios).toHaveCount(2)
    await expect(button(page, 'Отправить ответ')).toBeDisabled()
    await radios.nth(allow ? 0 : 1).press('Space')
    await button(page, 'Отправить ответ').press('Enter')
    await expect(page.locator('#status')).toBeFocused()
    await expect(page.locator('#status')).toHaveText('Подбираем товары')
    await expect(page.locator('.progress-copy')).toContainText(allow ? 'разрешили' : 'только исходный')
    await expect(rows(page).last()).toContainText('Ожидает подбора')
    await page.reload()
    await expect(open).toBeVisible()
  })
}

test('согласование только девяти позиций, Escape, возврат фокуса и сброс', async ({ page }) => {
  await page.goto('?scenario=review')
  const approve = button(page, 'Согласовать 9 позиций')
  await approve.click()
  const modal = page.getByRole('dialog')
  await expect(modal).toContainText(amount)
  await expect(modal).toContainText('не входит')
  await page.keyboard.press('Escape')
  await expect(approve).toBeFocused()
  await approve.press('Enter')
  await modal.getByRole('button', { name: 'Согласовать 9 позиций' }).click()
  await expect(page.locator('#status')).toHaveText('Предложение согласовано')
  await expect(page.locator('.amount')).toHaveText(amount)
  await expect(page.locator('.invoice')).toContainText('Не оплачен')
  await expect(rows(page).last()).toContainText('Подбираем товар')
  await expect(download(page)).toBeVisible()
  await button(page, 'Сбросить демо').click()
  await expect(page).toHaveURL(/scenario=matching/)
  await expect(page.locator('#status')).toHaveText('Подбираем товары')
})

test('запрос изменений требует комментария и возвращает к подбору', async ({ page }) => {
  await page.goto('?scenario=review')
  await button(page, 'Запросить изменения').click()
  await page.getByRole('textbox').fill('   ')
  await expect(button(page, 'Отправить запрос')).toBeDisabled()
  await page.getByRole('textbox').fill('Уточните срок отгрузки')
  await button(page, 'Отправить запрос').click()
  await expect(page.locator('#status')).toHaveText('Подбираем товары')
  await expect(page.locator('.progress-copy')).toContainText('запросили изменения')
})

test('реквизиты с нулями, копирование и клавиатура', async ({ page }) => {
  // Изолируем системный буфер обмена, проверяем содержимое вызова и уведомление.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (value: string) => { document.body.dataset.copied = value } },
    })
  })
  await page.goto('./')
  const open = button(page, 'Реквизиты')
  await open.press('Enter')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('buyer@example.com')
  await expect(dialog).toContainText('Учебный адрес, дом 0')
  await button(page, 'Скопировать реквизиты').press('Enter')
  await expect(dialog.getByRole('status')).toHaveText('Реквизиты скопированы')
  await expect(page.locator('body')).toHaveAttribute('data-copied', /ИНН\s+0{10}\s+КПП\s+0{9}/)
  await page.keyboard.press('Escape')
  await expect(open).toBeFocused()
})

test('фильтры, пустой результат и общий итог', async ({ page }) => {
  await page.goto('./')
  const search = page.getByRole('searchbox')
  for (const term of ['Ду110, 3 м', 'Sinikon', 'demo-001']) {
    await search.fill(term)
    await expect(rows(page)).toHaveCount(1)
    await expect(rows(page)).toContainText('DEMO-001')
  }
  await button(page, 'Ожидает подбора 1').press('Enter')
  await expect(page.getByText('Позиции не найдены')).toBeVisible()
  await button(page, 'Сбросить фильтры').click()
  await expect(rows(page)).toHaveCount(10)
  await button(page, 'Подобрано 9').click()
  await expect(rows(page)).toHaveCount(9)
  await button(page, 'Ожидает подбора 1').click()
  await expect(rows(page)).toHaveCount(1)
  await expect(rows(page)).toContainText('Не включена в итог')
  await expect(rows(page)).not.toContainText('₽')
  await expect(page.locator('.amount')).toHaveText(amount)
  await search.fill('тройник')
  await button(page, 'Сбросить демо').click()
  await expect(search).toHaveValue('')
  await expect(rows(page)).toHaveCount(10)
})

test('загрузка, некорректный JSON и повторная попытка', async ({ page }) => {
  const pattern = /\/order(?:-[\w-]+)?\.json(?:\?.*)?$/
  let release!: () => void
  const pause = new Promise<void>(resolve => { release = resolve })
  await page.route(pattern, async route => {
    if (route.request().resourceType() !== 'fetch') return route.continue()
    await pause
    await route.fulfill({ json: { items: [] } })
  })
  await page.goto('./')
  await expect(page.getByText('Загружаем заявку…')).toBeVisible()
  release()
  await expect(page.getByRole('alert')).toBeVisible()
  await page.unroute(pattern)
  await button(page, 'Повторить попытку').click()
  await expect(rows(page)).toHaveCount(10)
})

for (const width of [360, 390, 768, 1440]) {
  test(`все состояния без горизонтальной прокрутки, ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 840 })
    await page.goto('./')
    for (const state of ['matching', 'received', 'clarification', 'review', 'confirmed']) {
      await scenario(page).selectOption(state)
      await expect(rows(page)).toHaveCount(10)
      await page.evaluate(() => document.fonts.ready)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      const overflowing = await page.locator('td, th, .card, .steps, .progress-copy, .names')
        .evaluateAll(nodes => nodes.filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.className))
      expect(overflowing, state).toEqual([])
      if (width <= 768 && state !== 'received') {
        const link = await download(page).boundingBox()
        const firstItem = await rows(page).first().boundingBox()
        expect(link!.y + link!.height).toBeLessThan(firstItem!.y)
      }
    }
  })
}
