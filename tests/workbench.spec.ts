import { test, expect } from '@playwright/test'
import { PNG } from 'pngjs'
import jsQR from 'jsqr'
import { mkdir } from 'node:fs/promises'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: '库存台账' })).toBeVisible()
})
test('工作台、筛选与移动布局', async ({ page }) => {
  await mkdir('.tmp', { recursive: true })
  await page.screenshot({ path: '.tmp/desktop.png', fullPage: true })
  await page.getByRole('button', { name: /低库存预警/ }).click()
  await expect(page.locator('tbody tr')).toHaveCount(3)
  await page.getByRole('button', { name: '重置' }).click()
  await page.getByLabel('切换仓库').selectOption('LW02')
  await page.getByLabel('搜索物资').fill('DEMO-105')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await page.getByLabel('切换仓库').selectOption('')
  for (const width of [1280, 1024, 768, 390]) {
    await page.setViewportSize({ width, height: 844 })
    await expect(page.getByRole('button', { name: '收货入库' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await page.screenshot({ path: '.tmp/mobile.png' })
})
test('扫码定位、读回二维码、打印申请不改变身份', async ({ page }) => {
  await page.keyboard.press('F2')
  const query = page.getByPlaceholder('扫描实物码', { exact: false })
  await query.fill('lw-000001')
  await query.press('Enter')
  const d = page.getByRole('dialog')
  await expect(d).toContainText('深沟球轴承')
  await d.getByText('打印标签').click()
  const img = PNG.sync.read(await d.locator('.label svg').screenshot())
  expect(jsQR(new Uint8ClampedArray(img.data), img.width, img.height)?.data).toBe('LW-000001')
  await page.pdf({ path: '.tmp/label.pdf', preferCSSPageSize: true })
  await page.evaluate(() => {
    window.print = () => {
      document.title = '打印对话框已调用'
    }
  })
  await d.getByText('申请并打印').click()
  await expect(page).toHaveTitle('打印对话框已调用')
  await expect(d).not.toBeVisible()
  await page.keyboard.press('F2')
  await query.fill('A-01-01')
  await query.press('Enter')
  await expect(d.getByText('打印库位标签')).toBeVisible()
  await page.pdf({ path: '.tmp/bin.pdf', preferCSSPageSize: true })
})
test('序列件从收货到上架，错码被拒绝，回车不会过账', async ({ page }) => {
  const d = page.getByRole('dialog')
  await page.getByText('收货入库', { exact: true }).click()
  await d.locator('[name=sku]').selectOption('DEMO-102')
  await d.locator('[name=source]').fill('PO-T01')
  await d.locator('[name=ref]').fill('S-2026-0001')
  await d.getByRole('button', { name: '确认收货登记' }).click()
  const tag = await d.locator('dd').first().innerText()
  await d.getByText('质量验收', { exact: true }).click()
  await d.locator('[name=pass]').selectOption('yes')
  await d.locator('[name=report]').fill('QC-1')
  await d.getByText('确认质量验收').click()
  await d.getByText('扫码上架', { exact: true }).click()
  await d.locator('[name=scan]').fill('LW-000001')
  await d.locator('[name=scan]').press('Enter')
  await d.locator('[name=bin]').fill('A-03-03')
  await d.locator('[name=bin]').press('Enter')
  await expect(d.getByText('确认扫码上架')).toBeVisible()
  await d.getByText('确认扫码上架').click()
  await expect(d).toContainText('实物码不符')
  await d.locator('[name=scan]').fill(tag)
  await d.getByText('确认扫码上架').click()
  await expect(d.locator('dd')).toContainText(['A-03-03'])
})
test('整标发运到另一仓扫码签收', async ({ page }) => {
  await page.getByLabel('搜索物资').fill('LW-000001')
  await page.getByText('详情', { exact: true }).click()
  const d = page.getByRole('dialog')
  await d.getByText('调拨发运').click()
  await d.locator('[name=scan]').fill('LW-000001')
  await d.locator('[name=dest]').selectOption('LW03')
  await d.locator('[name=order]').fill('DB-1001')
  await d.getByText('确认调拨发运').click()
  await d.getByText('调拨签收', { exact: true }).click()
  await d.locator('[name=scan]').fill('LW-000001')
  await d.locator('[name=bin]').fill('C-02-01')
  await d.getByText('确认调拨签收').click()
  await expect(d.locator('dd')).toContainText(['大坝现场仓', 'C-02-01'])
})
test('手持端工单领用、分包退回、差异冻结', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const d = page.getByRole('dialog')
  const lookup = async (tag: string) => {
    await page.getByText('扫码查询', { exact: false }).first().click()
    const q = d.locator('input')
    await q.fill(tag)
    await q.press('Enter')
  }
  await lookup('LW-000007')
  await d.getByText('工单领用', { exact: true }).click()
  for (const [name, value] of Object.entries({
    scan: 'LW-000007',
    order: 'WO-076',
    qty: '3',
    department: '机修班',
    person: '李工',
    equipment: '2号机',
    purpose: '检修',
  })) {
    await d.locator('[name=' + name + ']').fill(value)
  }
  await d.getByText('确认工单领用').click()
  const tag = await d.locator('dd').first().innerText()
  expect(tag).not.toBe('LW-000007')
  await d.getByText('退库送检', { exact: true }).click()
  await d.locator('[name=scan]').fill(tag)
  await d.locator('[name=reason]').fill('未使用')
  await d.getByText('确认退库送检').click()
  await expect(d.locator('.badge')).toContainText('待验收')
  await d.getByLabel('关闭').click()
  await lookup('LW-000007')
  const bin = await d.locator('dd').nth(7).innerText()
  await d.getByText('实物盘点', { exact: true }).click()
  await d.locator('[name=scan]').fill('LW-000007')
  await d.locator('[name=bin]').fill(bin)
  await d.locator('[name=actual]').fill('0')
  await d.locator('[name=reason]').fill('位置待查')
  await d.getByText('确认实物盘点').click()
  await expect(d.locator('.badge')).toContainText('盘点冻结')
  await expect(d.locator('dd')).toContainText(['27 个'])
})
