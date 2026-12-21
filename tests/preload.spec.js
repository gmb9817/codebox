import { test, expect } from '@playwright/test'

test('loads all runtimes before Run and reuses a pending download', async ({ page }) => {
  const requests = []
  page.on('request', request => requests.push(new URL(request.url()).pathname))
  let release
  const gate = new Promise(resolve => { release = resolve })
  await page.route('**/python.wasm.gz', async route => {
    await gate
    await route.continue()
  })
  await page.goto('./')
  const paths = ['clang.wasm.gz', 'lld.wasm.gz', 'memfs.wasm.gz', 'sysroot.tar.gz',
    'python.wasm.gz', 'quickjs.wasm']
  const counts = () => paths.map(file => requests.filter(path => path.endsWith('/' + file)).length)
  try {
    await expect.poll(counts, { timeout: 30000 }).toEqual(paths.map(() => 1))
    expect(requests.some(path => /\/typescript-.*\.js$/.test(path))).toBe(true)
    await expect(page.locator('#empty')).toBeVisible()
    await page.selectOption('#lang', 'py')
    await page.click('#codeTools')
    await page.getByRole('button', { name: '예제 불러오기' }).click()
    await page.fill('#stdin', '3\n4 2 1')
    await page.click('#run')
    await expect(page.locator('#busy')).toBeVisible()
  } finally {
    release()
  }
  await expect(page.locator('#log')).toHaveText('Sorted: 1 2 4', { timeout: 20000 })
  expect(counts()).toEqual(paths.map(() => 1))
})
