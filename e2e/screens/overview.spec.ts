import { expect, test } from '@playwright/test';
import { blockWrites } from '../support/guard';
import { forceEnglish } from '../support/session';
import { activePanel } from '../support/shell';

const OVERVIEW_API = '**/api/v1/contents/about-pages/overview';

test.beforeEach(async ({ page }) => {
  await forceEnglish(page);
  await blockWrites(page);
});

test('Overview changes language without moving or clearing either draft', async ({ page }) => {
  let body = { bodyVn: '<p>Giới thiệu</p>', bodyEn: '<p>Introduction</p>' };
  await page.route(OVERVIEW_API, async (route) => {
    const request = route.request();
    if (request.method() === 'PUT') body = request.postDataJSON();
    await route.fulfill({ json: { status: 200, data: { registered: true, pstNo: '1', ...body } } });
  });
  await page.goto('/content/about/overview');
  const panel = activePanel(page);
  await expect(panel.getByRole('heading', { level: 1 })).toHaveText('Overview Management');
  const vn = panel.getByLabel('Body (VN)');
  const en = panel.getByLabel('Body (EN)');
  await expect(vn).toHaveText('Giới thiệu');
  await expect(en).toHaveText('Introduction');
  await vn.fill('Tổng quan');
  await en.fill('Overview');
  await page.getByRole('banner').getByText('Eng', { exact: true }).click();
  await page.getByText('Tiếng Việt', { exact: true }).click();

  await expect(panel.getByRole('heading', { level: 1 })).toHaveText('Quản lý tổng quan');
  const breadcrumb = panel.getByRole('navigation');
  await expect(breadcrumb).toContainText('Quản lý nội dung');
  await expect(breadcrumb).toContainText('Quản lý giới thiệu VAMC');
  await expect(panel.getByLabel('Nội dung (VN)')).toHaveText('Tổng quan');
  await expect(panel.getByLabel('Nội dung (EN)')).toHaveText('Overview');
  const toolbar = panel.getByRole('toolbar', { name: 'Định dạng' }).first();
  await expect(toolbar.getByRole('button')).toHaveCount(20);
  await expect(toolbar.getByRole('button', { name: 'In đậm' })).toBeVisible();
  await panel.getByRole('button', { name: 'Lưu' }).click();
  await expect.poll(() => body).toEqual({ bodyVn: '<p>Tổng quan</p>', bodyEn: '<p>Overview</p>' });
  await page.reload();
  await expect(vn).toHaveText('Tổng quan');
  await expect(en).toHaveText('Overview');
});

test('Overview rejects empty HTML in VN and omits empty EN when saving', async ({ page }) => {
  const writes: unknown[] = [];
  const data = { registered: true, pstNo: '1', bodyVn: '<p><br></p>', bodyEn: '<p>&nbsp;</p>' };
  await page.route(OVERVIEW_API, async (route) => {
    const request = route.request();
    if (request.method() === 'PUT') writes.push(request.postDataJSON());
    await route.fulfill({ json: { status: 200, data } });
  });
  await page.goto('/content/about/overview');
  const panel = activePanel(page);
  const save = panel.getByRole('button', { name: 'Save', exact: true });
  await save.click();
  await expect(panel.getByText('Body (VN) is required.')).toBeVisible();
  expect(writes).toHaveLength(0);
  await panel.getByLabel('Body (VN)').fill('Giới thiệu');
  await save.click();
  await expect.poll(() => writes).toEqual([{ bodyVn: '<p>Giới thiệu</p>' }]);
});
