import { test, expect } from '@playwright/test'
import type { Page, Download } from '@playwright/test'
import { strFromU8, unzipSync } from 'fflate'
async function openReport(page: Page, warehouse = '') {
  await page.goto('/')
  await page.getByRole('button', { name: '登录', exact: true }).click()
  const dialog = page.getByRole('dialog')
  if (warehouse) {
    await dialog.getByRole('button', { name: /单仓管理员/ }).click()
    await dialog.getByLabel('管理仓库').selectOption(warehouse)
  }
  await dialog.getByRole('button', { name: '登录', exact: true }).click()
  await page.getByRole('button', { name: '库存报告' }).click()
  await expect(page.locator('h1')).toHaveText('库存报告')
}
async function read(download: Download) {
  expect(download.suggestedFilename()).toMatch(/\.xlsx$/)
  const files = unzipSync(Buffer.concat(await (await download.createReadStream()).toArray()))
  return Object.keys(files)
    .filter((path) => path.startsWith('xl/worksheets/'))
    .sort()
    .map((path) => strFromU8(files[path]))
}

test('总管切换仓库、报表日期和汇总维度，筛选后只导出匹配记录', async ({ page }) => {
  await openReport(page)
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await expect(page.locator('.sheet-overview tbody tr')).toHaveCount(4)
  await button('收发存').click()
  await button('近 7 天').click()
  await expect(page.locator('.sheet-balance tbody .rpRisk')).toHaveCount(0)
  await page.getByLabel('收发存汇总维度').selectOption('sku')
  await expect(page.locator('thead')).not.toContainText('批次')
  await page.getByLabel('结束日期').fill('')
  await expect(button('导出本表')).toBeDisabled()
  await button('近 30 天').click()
  await page.getByLabel('切换仓库').selectOption('LW02')
  await button('库存台账').click()
  await page.getByLabel('搜索当前报表').fill('lw-000002')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  const saved = page.waitForEvent('download')
  await button('导出本表').click()
  const files = await read(await saved)
  expect(files).toHaveLength(1)
  expect(files[0]).toContain('LW-000002')
  expect(files[0]).not.toMatch(/LW-000001|LW-000026|备件主仓/)
  for (const width of [320, 390, 768, 1024]) {
    await page.setViewportSize({ width, height: 760 })
    await button('库存概览').click()
    await expect(button('效期预警')).toBeInViewport()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await button('盘点差异').click()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
})
test('单仓整套 Excel 保持权限并包含盘点公式、表头与筛选', async ({ page }) => {
  await openReport(page, 'LW02')
  await expect(page.getByLabel('切换仓库')).toHaveCount(0)
  await page.getByRole('button', { name: '盘点差异' }).click()
  await expect(page.locator('tbody')).toContainText('盘亏')
  await page.getByRole('button', { name: '导出整套' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('厂房现场仓')
  const download = page.waitForEvent('download')
  await dialog.getByRole('button', { name: '下载 Excel' }).click()
  const sheets = await read(await download)
  expect(sheets).toHaveLength(7)
  for (const xml of sheets) {
    expect(xml).toContain('厂房现场仓')
    expect(xml).not.toMatch(/备件主仓|大坝现场仓|LW-000001|LW-000003|LW-000013/)
    expect(xml).toContain('state="frozen"')
    expect(xml).toContain('<autoFilter')
  }
  expect(sheets[4]).toContain('ROUND(L5*E5,2)')
  expect(sheets[4]).toContain('复核人')
  expect(sheets[5]).toContain('建议补货量')
  expect(sheets[6]).toContain('已过期')
})
