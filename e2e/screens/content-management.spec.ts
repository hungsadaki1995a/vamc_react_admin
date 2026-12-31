import { expect, test, type Page } from '@playwright/test';
import { blockWrites } from '../support/guard';
import { forceEnglish } from '../support/session';
import { activePanel, topModal } from '../support/shell';

test.beforeEach(async ({ page }) => {
  await forceEnglish(page);
  await blockWrites(page);
});

async function mockBanners(page: Page, homeCount: number, memberFull = false) {
  const positions = [
    { positionId: 'MAIN_TOP', positionName: 'Home Banner', count: homeCount, maxCount: 5 },
    {
      positionId: 'MEMBER_TOP',
      positionName: 'Member Banner',
      count: Number(memberFull),
      maxCount: 1,
    },
    { positionId: 'ABOUT_TOP', positionName: 'About Banner', count: 1, maxCount: 1 },
  ].map((p) => ({ ...p, full: p.count === p.maxCount }));
  const rows = positions
    .flatMap(({ positionId, count }) =>
      Array.from({ length: count }, (_, i) => ({
        bannerId: positionId + i,
        positionId,
        order: i + 1,
        title: positionId + (i + 1),
      })),
    )
    .reverse();
  await page.route('**/contents/banners/positions', (route) =>
    route.fulfill({ json: { status: 200, data: positions } }),
  );
  await page.route('**/contents/banners?*', (route) => {
    const id = new URL(route.request().url()).searchParams.get('positionId');
    const content = rows.filter((row) => !id || row.positionId === id);
    return route.fulfill({
      json: { status: 200, data: { content, totalElements: content.length } },
    });
  });
  await page.goto('/content/banner');
  return activePanel(page);
}

test('A07060100 Banner location, order and capacity on register and edit', async ({ page }) => {
  const panel = await mockBanners(page, 4);
  await panel.getByRole('button', { name: 'New' }).click();
  const modal = topModal(page);
  await expect(modal).toContainText('Home Banner');
  const order = modal.getByRole('spinbutton');
  await expect(order).toHaveValue('5');
  await modal
    .locator('input[type=file]')
    .setInputFiles({ name: 'fake.jpg', mimeType: 'text/plain', buffer: Buffer.from('invalid') });
  await expect(modal.getByText(/Only JPG, PNG/)).toBeVisible();
  await order.fill('2');
  await modal.locator('.ant-select').click();
  await expect(page.locator('.ant-select-item-option-disabled')).toHaveText('About Banner');
  await page.locator('.ant-select-item-option').getByText('Member Banner').click();
  await expect(order).toHaveValue('1');
  await expect(order).toBeDisabled();
  await modal.getByRole('button', { name: 'Cancel' }).click();
  await panel.getByText('MAIN_TOP2').click();
  await expect(modal.getByRole('combobox')).toBeDisabled();
  await expect(order).toHaveValue('2');
  await expect(order).toHaveAttribute('aria-valuemax', '4');
});

test('A07060100 Banner list sorts by location then order and filters only on Search', async ({
  page,
}) => {
  const panel = await mockBanners(page, 5);
  const titles = panel.locator('tbody tr[data-row-key] td:nth-child(4)');
  await expect(titles).toHaveText([
    'MAIN_TOP1',
    'MAIN_TOP2',
    'MAIN_TOP3',
    'MAIN_TOP4',
    'MAIN_TOP5',
    'ABOUT_TOP1',
  ]);
  await panel.locator('.ant-select').click();
  await page.locator('.ant-select-item-option').getByText('About Banner').click();
  await expect(titles).toHaveCount(6);
  await panel.getByRole('button', { name: 'Search' }).click();
  await expect(titles).toHaveText(['ABOUT_TOP1']);
  await panel.getByRole('button', { name: 'Reset' }).click();
  await expect(titles).toHaveCount(6);
  await panel.getByRole('button', { name: 'New' }).click();
  await expect(topModal(page)).toContainText('Member Banner');
});

test('A07060100 Banner saves the selected location and deletes only the chosen row', async ({
  page,
}) => {
  const panel = await mockBanners(page, 2);
  const writes: unknown[] = [];
  await page.route('**/contents/banners/images', (route) =>
    route.fulfill({ json: { status: 200, data: { fileUnqId: 'image-id' } } }),
  );
  await page.route('**/attachments/image-id/1/preview', (route) =>
    route.fulfill({ body: '', contentType: 'image/png' }),
  );
  await page.route('**/contents/banners', (route) => {
    writes.push(route.request().postDataJSON());
    return route.fulfill({ json: { status: 200, data: {} } });
  });
  await panel.getByRole('button', { name: 'New' }).click();
  const modal = topModal(page);
  await modal.locator('.ant-select').click();
  await page.locator('.ant-select-item-option').getByText('Member Banner').click();
  const title = modal.getByPlaceholder('Enter the title.');
  await expect(title).toHaveAttribute('maxlength', '50');
  await title.fill('    ');
  const register = modal.getByRole('button', { name: 'Register' });
  await register.click();
  await expect(modal.getByText('Banner Title is required.')).toBeVisible();
  await title.fill('Đăng ký & <1>');
  await modal.locator('input[type=file]').setInputFiles({
    name: 'banner.png',
    mimeType: 'image/png',
    buffer: Buffer.alloc(10 * 1024 * 1024),
  });
  await expect(modal.locator('input[readonly]:not([role=combobox])')).toHaveValue('banner.png');
  await register.click();
  await expect(modal).toBeHidden();
  expect(writes).toEqual([
    { positionId: 'MEMBER_TOP', order: 1, title: 'Đăng ký & <1>', imageFileId: 'image-id' },
  ]);
  await panel.getByText('ABOUT_TOP1').click();
  await expect(modal.getByRole('spinbutton')).toBeDisabled();
  await modal.getByRole('button', { name: 'Delete' }).click();
  await topModal(page).getByRole('button', { name: 'Confirm' }).click();
  await expect.poll(() => writes[1]).toEqual({ bannerIds: ['ABOUT_TOP0'] });
});

test('A07060100 New is disabled when every location is full', async ({ page }) => {
  const panel = await mockBanners(page, 5, true);
  await expect(panel.getByText('MEMBER_TOP1')).toBeVisible();
  await expect(panel.getByRole('button', { name: 'New' })).toBeDisabled();
});

test('A07010000 Notice requires both calendar dates and resets the range', async ({ page }) => {
  await page.goto('/content/notice');
  const panel = activePanel(page);
  const dates = panel.getByPlaceholder('DD-MM-YYYY');
  for (const date of [dates.first(), dates.last()])
    await expect(date).toHaveJSProperty('readOnly', true);
  await dates.first().click();
  await page.locator('.ant-picker-cell-in-view').first().click();
  await panel.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByText('Please set both the start date and end date.')).toBeVisible();
  await topModal(page).getByRole('button').last().click();
  await dates.last().click();
  await page.locator('.ant-picker-cell-in-view:visible').last().click();
  const search = page.waitForRequest(
    (r) =>
      r.url().includes('/contents/notices?') &&
      r.url().includes('fromDate=') &&
      r.url().includes('toDate='),
  );
  await panel.getByRole('button', { name: 'Search' }).click();
  await search;
  await panel.getByRole('button', { name: 'Reset' }).click();
  await expect(dates.first()).toHaveValue('');
  await expect(dates.last()).toHaveValue('');
});

test('A07040000 Direct Inquiry shows Login ID on list and answer popup', async ({ page }) => {
  const row = {
    pstNo: '123',
    customerLoginId: 'member-123',
    title: 'Inquiry sample',
    answerStatus: 'UNANSWERED',
  };
  await page.route('**/contents/inquiries?*', (route) =>
    route.fulfill({ json: { status: 200, data: { content: [row], totalElements: 1 } } }),
  );
  await page.route('**/contents/inquiries/123', (route) =>
    route.fulfill({ json: { status: 200, data: row } }),
  );
  await page.goto('/content/direct-inquiry');
  await expect(activePanel(page).getByText('Login ID', { exact: true })).toBeVisible();
  await activePanel(page).getByText(row.customerLoginId).click();
  await expect(topModal(page)).toContainText('Login ID');
  await expect(topModal(page)).toContainText(row.customerLoginId);
  await topModal(page).locator('[contenteditable=true]').fill('   ');
  await topModal(page).getByRole('button', { name: 'Answer', exact: true }).click();
  await expect(topModal(page).getByText('Answer is required.')).toBeVisible();
});

test('A07050000 FAQ question limit in both languages and default rank', async ({ page }) => {
  await page.route('**/contents/faqs?*', (route) =>
    route.fulfill({ json: { status: 200, data: { content: [], totalElements: 3 } } }),
  );
  await page.goto('/content/faq');
  await activePanel(page).getByRole('button', { name: 'New' }).click();
  const modal = topModal(page);
  const questions = modal.getByPlaceholder('Enter the question.');
  await expect(questions).toHaveCount(2);
  for (const field of await questions.all())
    await expect(field).toHaveAttribute('maxlength', '1000');
  await expect(modal.getByRole('spinbutton')).toHaveValue('1');
  await modal.getByText('Published', { exact: true }).click();
  await expect(modal.getByRole('spinbutton')).toHaveAttribute('aria-valuemax', '4');
});

test('A07100300 Directions rejects malformed contacts and accepts an international number', async ({
  page,
}) => {
  const api = '**/contents/about-pages/directions';
  let saves = 0;
  await page.route(api, (route) => {
    if (route.request().method() === 'PUT') saves++;
    return route.fulfill({
      json: {
        status: 200,
        data: { addressVn: 'Hà Nội', mapLocation: 'Hà Nội', businessHoursVn: '8-17' },
      },
    });
  });
  await page.goto('/content/about/directions');
  const panel = activePanel(page);
  const phone = panel.getByLabel('Phone', { exact: true });
  const email = panel.getByLabel('Email', { exact: true });
  const save = panel.getByRole('button', { name: 'Save' });
  await phone.fill('abc');
  await email.fill('a@b..com');
  await save.click();
  await expect(panel.getByText(/valid email/)).toBeVisible();
  await expect(panel.getByText(/valid phone/)).toBeVisible();
  expect(saves).toBe(0);
  await phone.fill('+84 (24) 1234-5678 ext. 12');
  await email.fill('a+b@example.com');
  await save.click();
  await expect.poll(() => saves).toBe(1);
});

test('A07020100 News checks attachment type and size before the five-file limit', async ({
  page,
}) => {
  await page.goto('/content/news/list');
  await activePanel(page).getByRole('button', { name: 'New' }).click();
  const modal = topModal(page);
  const picker = modal.locator('input[type=file][multiple]');
  const pdf = { name: 'file.pdf', mimeType: 'application/pdf', buffer: Buffer.from('pdf') };
  await picker.setInputFiles([...Array(5).fill(pdf), { ...pdf, name: 'file.exe' }]);
  await expect(modal.getByText(/Only pdf/)).toBeVisible();
  await picker.setInputFiles(Array(6).fill(pdf));
  await expect(modal.getByText('You can upload up to 5 files.')).toBeVisible();
  await picker.setInputFiles({ ...pdf, buffer: Buffer.alloc(10 * 1024 * 1024 + 1) });
  await expect(modal.getByText(/Only pdf/)).toBeVisible();
});

test('A07010000 Notice rejects whitespace markup and empty attachments', async ({ page }) => {
  await page.goto('/content/notice');
  await activePanel(page).getByRole('button', { name: 'New' }).click();
  const modal = topModal(page);
  await modal
    .locator('input[type=file]')
    .first()
    .setInputFiles({ name: 'empty.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(0) });
  await expect(modal.getByText(/10MB or less/)).toBeVisible();
  await modal.locator('[contenteditable=true]').first().fill('   ');
  await modal.getByRole('button', { name: 'Register' }).click();
  await expect(modal.getByText('Content is required.')).toBeVisible();
});

test('A07010000 Notice editor rejects unsupported image URLs and preserves local images', async ({
  page,
}) => {
  await page.route('**/sample.png', (route) =>
    route.fulfill({ contentType: 'image/png', body: '' }),
  );
  await page.goto('/content/notice');
  await activePanel(page).getByRole('button', { name: 'New' }).click();
  const modal = topModal(page);
  const image = modal
    .getByRole('toolbar')
    .first()
    .getByRole('button', { name: 'Image', exact: true });
  const images = modal.locator('[contenteditable=true] img');
  page.once('dialog', (dialog) => dialog.accept('invalid:sample'));
  await image.click();
  await expect(images).toHaveCount(0);
  page.once('dialog', (dialog) => dialog.accept('/sample.png'));
  await image.click();
  await expect(images).toHaveAttribute('src', '/sample.png');
});
