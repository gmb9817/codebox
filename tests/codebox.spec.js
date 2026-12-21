import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  page.on('pageerror', err => console.error(err))
  page.on('requestfailed', req => console.error(req.url(), req.failure()))
  await page.goto('./')
  await expect(page.locator('.cm-editor')).toBeVisible()
})

async function execute(page) {
  await page.locator('#run').click()
  await expect(page.locator('#result')).toBeVisible({ timeout: 45000 })
  console.log(await page.locator('#result').innerText(), await page.locator('#log').innerText())
}

for (const lang of ['cpp','c','py','js','ts']) {
  test(lang + ' runs locally with stdin', async ({ page }) => {
    const remote = []
    page.on('request', req => {
      if (!req.url().startsWith('http://127.0.0.1:4173/codebox/')) remote.push(req.url())
    })
    await page.selectOption('#lang', lang)
    await expect(page.locator('.cm-content')).toHaveText('')
    await expect(page.locator('#stdin')).toHaveValue('')
    await page.getByRole('button', { name: '예제 불러오기' }).click()
    await page.fill('#stdin', '4\n8 1 4 3')
    await execute(page)
    await expect(page.locator('#log')).toHaveText(lang === 'c' ? 'Sum: 16' : 'Sorted: 1 3 4 8')
    await expect(page.locator('#result')).toContainText('exit 0')
    expect(remote).toEqual([])
  })
}

async function edit(page, code) {
  await page.locator('.cm-content').click()
  await page.keyboard.press('Control+a')
  await page.keyboard.insertText(code)
}

test('blank first visit, explicit examples and saved drafts', async ({ page }) => {
  const editor = page.locator('.cm-content')
  await expect(editor).toHaveText('')
  await expect(page.locator('#stdin')).toHaveValue('')
  await page.click('#reset')
  await page.reload()
  await expect(editor).toContainText('#include')
  await edit(page, 'int main() {}')
  await page.fill('#stdin', 'test')
  await page.click('#reset')
  await page.click('#close')
  await page.selectOption('#lang', 'py')
  await expect(editor).toHaveText('')
  await page.selectOption('#lang', 'cpp')
  await expect(editor).toHaveText('int main() {}')
  await expect(page.locator('#stdin')).toHaveValue('test')
})

test('compiler diagnostics', async ({ page }) => {
  await edit(page, 'int main() { return 0 }')
  await execute(page)
  await expect(page.locator('#result')).toContainText('컴파일 오류')
  await expect(page.locator('#log')).toContainText('error:')
})

test('Python handles Unicode input and output', async ({ page }) => {
  await page.selectOption('#lang', 'py')
  await edit(page, 'print(input(), input())')
  await page.fill('#stdin', '코드\n상자')
  await execute(page)
  await expect(page.locator('#log')).toHaveText('코드 상자')
})

test('output limit and keyboard execution', async ({ page }) => {
  await page.selectOption('#lang', 'js')
  await edit(page, 'print("x".repeat(140000))')
  await page.keyboard.press('Control+Enter')
  await expect(page.locator('#log')).toContainText('출력 한도')
})

test('sharing never auto-runs or replaces a draft', async ({ page }) => {
  await page.selectOption('#lang', 'js')
  await edit(page, 'console.log("안녕", readline());')
  await page.fill('#stdin', '세계')
  await page.click('#share')
  const url = await page.inputValue('#url')
  await page.click('#close')
  await edit(page, 'while (true) {}')
  await page.click('#run')
  await expect(page.locator('#progress')).toHaveText('실행 중')
  await page.keyboard.press('Escape')
  await expect(page.locator('#log')).toContainText('중지')
  await page.goto(url)
  await expect(page.locator('#empty')).toBeVisible()
  await execute(page)
  await expect(page.locator('#log')).toHaveText('안녕 세계')
  await page.goto('./')
  await expect(page.locator('.cm-content')).toContainText('while (true)')
})

test('compiler options match the preview and change diagnostics', async ({ page }) => {
  await page.selectOption('#lang', 'c')
  await page.check('#strict')
  await page.check('#optimize')
  await page.selectOption('#standard', 'gnu11')
  await expect(page.locator('#command')).toContainText('-std=gnu11 -Wall -Wextra -O2 -Werror')
  await edit(page, 'int main(void) { int unused; return 0; }')
  await execute(page)
  await expect(page.locator('#result')).toContainText('컴파일 오류')
  await expect(page.locator('#log')).toContainText('unused')
  await page.uncheck('#warnings')
  await expect(page.locator('#strict')).not.toBeChecked()
  await execute(page)
  await expect(page.locator('#result')).toContainText('exit 0')
  await expect(page.locator('#log')).toHaveText('')
})

test('fold input, expand editor and change mobile options', async ({ page }) => {
  await page.click('#fold')
  await expect(page.locator('#stdin')).toBeHidden()
  await page.click('#fold')
  await expect(page.locator('#stdin')).toBeVisible()
  await page.click('#expand')
  await expect(page.locator('aside')).toBeHidden()
  await page.keyboard.press('Escape')
  await page.setViewportSize({width:390,height:844})
  await page.click('#toggleOptions')
  await page.uncheck('#numbers')
  await expect(page.locator('.cm-lineNumbers')).toHaveCount(0)
  await expect(page.locator('#inputLines')).toBeHidden()
  await page.check('#numbers')
  await page.selectOption('#lang','py')
  await expect(page.locator('#compilerOptions')).toBeHidden()
  await expect(page.locator('#command')).toHaveText('python3 main.py')
})

test('layout and settings', async ({ page }) => {
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  for (const [width, height] of [[1440,900], [768,768], [390,844], [320,640]]) {
    await page.setViewportSize({width, height})
    await page.reload()
    await expect(page.locator('.cm-editor')).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const command = page.locator('#command')
    expect(await command.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    if (width <= 820) await expect(page.locator('.cm-content')).toHaveClass(/cm-lineWrapping/)
    const line = await page.locator('.cm-line').first().boundingBox()
    const number = await page.locator('.cm-activeLineGutter').boundingBox()
    expect(Math.abs(line.y - number.y)).toBeLessThan(2)
    await page.screenshot({path: 'test-results/screen-' + width + '.png', fullPage: true})
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
  await page.click('#theme')
  await page.click('#settings')
  await page.selectOption('#size','18')
  await page.check('#wrap')
  await page.click('#close')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.setViewportSize({width:1280,height:800})
  await page.screenshot({path:'test-results/dark.png',fullPage:true})
})
