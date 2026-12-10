// 最小のシナリオ: アプリが起動し，オフラインでも開けることを確認する
import { expect } from 'playwright/test'

export default async function scenario({ page, context, check }) {
  await check('トップ画面にアプリ名が表示される', async () => {
    await page.goto('./')
    await expect(page.getByRole('heading', { name: 'PitchTraining' })).toBeVisible()
  })

  await check('Service Worker が有効になる', async () => {
    await page.evaluate(() => navigator.serviceWorker.ready)
  })

  await check('オフラインでも再読み込みできる', async () => {
    await context.setOffline(true)
    await page.reload()
    await expect(page.getByRole('heading', { name: 'PitchTraining' })).toBeVisible()
    await context.setOffline(false)
  })
}
