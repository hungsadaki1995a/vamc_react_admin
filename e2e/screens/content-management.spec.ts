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

test('A07060100 Banner Location sorts by menu order and keeps Home rows in order', async ({
  page,
}) => {
  const panel = await mockBanners(page, 2, true);
  const header = panel.getByRole('columnheader', { name: /Banner Location/ });
  const titles = panel.locator('tbody tr[data-row-key] td:nth-child(4)');
  const initial = ['MAIN_TOP1', 'MAIN_TOP2', 'MEMBER_TOP1', 'ABOUT_TOP1'];
  await expect(titles).toHaveText(initial);
  await header.click();
  await expect(header).toHaveAttribute('aria-sort', 'ascending');
  await header.click();
  await expect(titles).toHaveText(['ABOUT_TOP1', 'MEMBER_TOP1', 'MAIN_TOP1', 'MAIN_TOP2']);
  await panel.getByRole('button', { name: 'Reset' }).click();
  await expect(titles).toHaveText(initial);
});

for (const path of [
  'news/list',
  'news/media',
  'news/resources',
  'appraisal-notice',
  'sale-brokerage-notice',
  'notice',
]) {
  test(`Calendar-only period and one attachment at a time on ${path}`, async ({ page }) => {
    await page.goto('/content/' + path);
    const panel = activePanel(page);
    const dates = panel.getByPlaceholder('DD-MM-YYYY');
    await expect(dates).toHaveCount(2);
    for (const date of await dates.all()) await expect(date).toHaveJSProperty('readOnly', true);
    await panel.getByRole('button', { name: 'New' }).click();
    await expect(topModal(page).locator('input[type=file][accept*=".pdf"]')).toHaveJSProperty(
      'multiple',
      false,
    );
  });
}

test('A07060200 Header logo shows current size guidance and enforces format and size', async ({
  page,
}) => {
  await page.route('**/contents/logos/current', (route) =>
    route.fulfill({ json: { status: 200, data: { positionId: 'HEADER' } } }),
  );
  await page.goto('/content/logo');
  const panel = activePanel(page);
  const input = panel.locator('input[type=file][accept*=".svg"]').first();
  await expect(panel.getByText(/266 × 76/)).toHaveCount(2);
  for (const file of [
    { name: 'invalid.svg', mimeType: 'text/plain', buffer: Buffer.from('bad') },
    { name: 'large.png', mimeType: 'image/png', buffer: Buffer.alloc(2 * 1024 * 1024 + 1) },
  ]) {
    await input.setInputFiles(file);
    await expect(panel.getByText(/Only PNG, SVG/)).toBeVisible();
  }
});

test('A07060200 Footer and favicon preview locally and only the header is saved', async ({
  page,
}) => {
  const writes: unknown[] = [];
  const logo = { positionId: 'HEADER', imageFileId: 'old', imageFileName: 'old.png' };
  await page.route('**/contents/logos/current', (route) => {
    if (route.request().method() === 'PUT') {
      writes.push(route.request().postDataJSON());
      logo.imageFileId = 'new';
    }
    return route.fulfill({ json: { status: 200, data: logo } });
  });
  await page.route('**/contents/logos/images', (route) => {
    writes.push('upload');
    return route.fulfill({ json: { status: 200, data: { fileUnqId: 'new' } } });
  });
  await page.route('**/attachments/*/1/preview', (route) =>
    route.fulfill({ body: '', contentType: 'image/png' }),
  );
  await page.goto('/content/logo');
  const panel = activePanel(page);
  for (const text of [
    'Current Footer Logo',
    'Footer Logo File',
    'Current Favicon',
    'Favicon File',
  ]) {
    await expect(panel.getByText(text)).toBeVisible();
  }
  await expect(panel.getByText(/32 × 32/)).toBeVisible();
  await expect(panel.getByText(/preview only/i)).toBeVisible();
  const inputs = panel.locator('input[type=file]');
  const footer = inputs.nth(1);
  const favicon = inputs.nth(2);
  await expect(footer).toHaveAttribute('accept', '.png,.svg');
  await expect(favicon).toHaveAttribute('accept', '.ico,.png');
  const save = panel.getByRole('button', { name: 'Save Header Logo' });
  const svg = {
    name: 'footer.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="266" height="76"><rect width="266" height="76" fill="white"/></svg>',
    ),
  };
  await footer.setInputFiles({ ...svg, buffer: Buffer.alloc(2 * 1024 * 1024 + 1) });
  await expect(panel.getByText(/Only PNG, SVG/)).toBeVisible();
  await footer.setInputFiles(svg);
  await expect(panel.getByAltText('Current Footer Logo')).toHaveJSProperty('naturalWidth', 266);
  await expect(panel.getByText(/Only PNG, SVG/)).toBeHidden();
  const png = async (height: number) => {
    const url = await page.evaluate((h) => {
      const canvas = document.createElement('canvas');
      canvas.width = 32;
      canvas.height = h;
      return canvas.toDataURL();
    }, height);
    return {
      name: 'icon.png',
      mimeType: 'image/png',
      buffer: Buffer.from(url.split(',')[1], 'base64'),
    };
  };
  await favicon.setInputFiles(await png(16));
  await expect(panel.getByText(/Only square ICO/)).toBeVisible();
  const icon = await png(32);
  await favicon.setInputFiles(icon);
  await expect(panel.getByAltText('Current Favicon')).toHaveJSProperty('naturalWidth', 32);
  await expect(panel.getByText(/Only square ICO/)).toBeHidden();
  await expect(save).toBeDisabled();
  expect(writes).toEqual([]);
  await inputs.first().setInputFiles({ ...icon, name: 'header.png' });
  await save.click();
  await expect.poll(() => writes).toEqual(['upload', { imageFileId: 'new' }]);
  await expect(panel.getByAltText('Current Footer Logo')).toBeVisible();
});

test('A07060200 Read access disables all logo file inputs and hides Save', async ({ page }) => {
  await page.route('**/common/menus/my**', (route) =>
    route.fulfill({
      json: {
        status: 200,
        data: [
          {
            menuCd: 'A07060200',
            menuNmDisplay: 'Logo',
            menuAuthrt: 'RD',
            sortPath: '001',
            children: [],
          },
        ],
      },
    }),
  );
  await page.route('**/contents/logos/current', (route) =>
    route.fulfill({ json: { status: 200, data: { positionId: 'HEADER' } } }),
  );
  await page.goto('/content/logo');
  const panel = activePanel(page);
  await expect(panel.locator('input[type=file]:disabled')).toHaveCount(3);
  await expect(panel.getByRole('button', { name: /Save/ })).toHaveCount(0);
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

for (const [menuCd, path, board] of [
  ['A07050000', 'faq', 'faqs'],
  ['A07040000', 'direct-inquiry', 'inquiries'],
]) {
  test(`${menuCd} Read-only users can inspect ${board} without write actions`, async ({ page }) => {
    const row = {
      pstNo: '426',
      title: 'Read-only item',
      published: 'Y',
      displayOrder: 1,
      displayOrderMax: 1,
      answerStatus: 'UNANSWERED',
      content: 'Sample',
    };
    await page.route('**/common/menus/my**', (route) =>
      route.fulfill({
        json: {
          status: 200,
          data: [{ menuCd, menuNmDisplay: board, menuAuthrt: 'RD', sortPath: '001', children: [] }],
        },
      }),
    );
    await page.route(`**/contents/${board}?*`, (route) =>
      route.fulfill({ json: { status: 200, data: { content: [row], totalElements: 1 } } }),
    );
    await page.route(`**/contents/${board}/426`, (route) =>
      route.fulfill({ json: { status: 200, data: row } }),
    );
    await page.goto('/content/' + path);
    const panel = activePanel(page);
    await expect(panel.getByText(row.title)).toBeVisible();
    await expect(panel.getByRole('button', { name: 'New' })).toHaveCount(0);
    await panel.getByText(row.title).click();
    const modal = topModal(page);
    await expect(modal.getByText('Sample', { exact: true })).toBeVisible();
    await expect(modal.getByRole('button', { name: /^(Edit|Delete|Answer)$/ })).toHaveCount(0);
    await expect(modal.locator('[contenteditable=true]')).toHaveCount(0);
  });
}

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
  await expect(modal.getByRole('spinbutton')).toHaveJSProperty('readOnly', true);
});

test('A07050000 FAQ edit respects the rank limit returned for the selected record', async ({
  page,
}) => {
  const row = {
    pstNo: '42',
    title: 'FAQ test',
    content: '<p>Answer</p>',
    category: 'MEMB',
    published: 'Y',
    displayOrder: 2,
  };
  await page.route('**/contents/faqs?*', (route) =>
    route.fulfill({
      json: { status: 200, data: { content: [row], totalElements: 7 } },
    }),
  );
  await page.route('**/contents/faqs/42', (route) =>
    route.fulfill({
      json: { status: 200, data: { ...row, displayOrderMax: 3 } },
    }),
  );
  await page.goto('/content/faq');
  await activePanel(page).getByText(row.title).click();
  const order = topModal(page).getByRole('spinbutton');
  await expect(order).toHaveValue('2');
  await expect(order).toHaveAttribute('aria-valuemax', '3');
  await order.press('ArrowUp');
  await order.press('ArrowUp');
  await expect(order).toHaveValue('3');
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

test('A07100300 Directions validates map length on search and save and preserves phone formats', async ({
  page,
}) => {
  const saved: { phone: string; mapLocation: string }[] = [];
  const address = 'Đ'.repeat(300);
  await page.route('**/contents/about-pages/directions', (route) => {
    if (route.request().method() === 'PUT') saved.push(route.request().postDataJSON());
    return route.fulfill({
      json: {
        status: 200,
        data: {
          addressVn: address,
          mapLocation: '',
          phone: '(+84-024) 3935 2880',
          email: 'office@example.com',
          businessHoursVn: '8-17',
        },
      },
    });
  });
  await page.route('https://www.google.com/maps**', (route) =>
    route.fulfill({ body: '', contentType: 'text/html' }),
  );
  await page.goto('/content/about/directions');
  const panel = activePanel(page);
  const map = panel.getByLabel('Map Location', { exact: true });
  const phone = panel.getByLabel('Phone', { exact: true });
  const save = panel.getByRole('button', { name: 'Save' });
  await panel.getByRole('button', { name: 'Find Location' }).click();
  await expect(panel.getByText(/256 characters/)).toBeVisible();
  await expect(map).toHaveValue('');
  await expect(panel.locator('iframe')).toHaveCount(0);
  const location = '21.028511,105.854164';
  await map.fill(location);
  await panel.getByRole('button', { name: 'Find Location' }).click();
  await expect(panel.locator('iframe')).toHaveAttribute(
    'src',
    `https://www.google.com/maps?q=${encodeURIComponent(location)}&z=16&output=embed`,
  );
  await map.fill(address.slice(0, 256));
  await phone.fill('(((1)))/.');
  await save.click();
  await expect(panel.getByText(/valid phone/)).toBeVisible();
  expect(saved).toHaveLength(0);
  await phone.fill('(+84-024) 3935 2880');
  await save.click();
  await expect.poll(() => saved.length).toBe(1);
  expect(saved[0]).toMatchObject({
    phone: '(+84-024) 3935 2880',
    mapLocation: address.slice(0, 256),
  });
});

test('A07100300 Directions blocks an overlong saved map location even without a search', async ({
  page,
}) => {
  let saves = 0;
  await page.route('https://www.google.com/maps**', (route) =>
    route.fulfill({ body: '', contentType: 'text/html' }),
  );
  await page.route('**/contents/about-pages/directions', (route) => {
    if (route.request().method() === 'PUT') saves++;
    return route.fulfill({
      json: {
        status: 200,
        data: {
          addressVn: 'Hà Nội',
          mapLocation: 'a'.repeat(257),
          phone: '024 3935 2880',
          email: 'office@example.com',
          businessHoursVn: '8-17',
        },
      },
    });
  });
  await page.goto('/content/about/directions');
  const panel = activePanel(page);
  await panel.getByRole('button', { name: 'Save' }).click();
  await expect(panel.getByText(/256 characters/)).toBeVisible();
  expect(saves).toBe(0);
});

test('A07020100 News checks attachment type and size before the five-file limit', async ({
  page,
}) => {
  await page.goto('/content/news/list');
  await activePanel(page).getByRole('button', { name: 'New' }).click();
  const modal = topModal(page);
  const picker = modal.locator('input[type=file][accept*=".pdf"]');
  const pdf = { name: 'file.pdf', mimeType: 'application/pdf', buffer: Buffer.from('pdf') };
  await picker.setInputFiles({ ...pdf, mimeType: 'text/plain' });
  await expect(modal.getByText(/Only pdf/)).toBeVisible();
  for (let i = 1; i <= 5; i++) {
    const name = 'file' + i + '.pdf';
    await picker.setInputFiles({ ...pdf, name });
    await expect(modal.getByText(name, { exact: true })).toBeVisible();
  }
  await picker.setInputFiles(pdf);
  await expect(modal.getByText('You can upload up to 5 files.')).toBeVisible();
  await picker.setInputFiles({ ...pdf, buffer: Buffer.alloc(10 * 1024 * 1024 + 1) });
  await expect(modal.getByText(/Only pdf/)).toBeVisible();
  await picker.setInputFiles(pdf);
  await expect(modal.getByText('You can upload up to 5 files.')).toBeVisible();
  await picker.setInputFiles({ ...pdf, name: 'file.exe' });
  await expect(modal.getByText(/Only pdf/)).toBeVisible();
});

test('News rejects a multi-file drop without adding a partial selection', async ({ page }) => {
  await page.goto('/content/news/list');
  await activePanel(page).getByRole('button', { name: 'New' }).click();
  const modal = topModal(page);
  const guide = modal.getByText(/Add files with/);
  await guide.evaluate((node) => {
    const dataTransfer = new DataTransfer();
    for (const name of ['a.pdf', 'b.pdf'])
      dataTransfer.items.add(new File(['test'], name, { type: 'application/pdf' }));
    node.dispatchEvent(new DragEvent('drop', { dataTransfer, bubbles: true, cancelable: true }));
  });
  await expect(modal.getByText(/one file at a time/)).toBeVisible();
  await expect(guide).toBeVisible();
});

test('Disclosure still accepts multiple files and rejects a mismatched MIME type atomically', async ({
  page,
}) => {
  await page.goto('/content/news/disclosure');
  await activePanel(page).getByRole('button', { name: 'New' }).click();
  const modal = topModal(page);
  const picker = modal.locator('input[type=file][accept*=".pdf"]');
  await expect(picker).toHaveJSProperty('multiple', true);
  const archive = {
    name: 'data.ZIP',
    mimeType: 'application/x-zip-compressed',
    buffer: Buffer.from('zip'),
  };
  const audio = { name: 'track.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('audio') };
  await picker.setInputFiles([archive, { ...audio, mimeType: 'text/plain' }]);
  await expect(modal.getByText(/Only pdf/)).toBeVisible();
  await expect(modal.getByText(archive.name)).toHaveCount(0);
  await picker.setInputFiles([archive, audio]);
  await expect(modal.getByText(archive.name)).toBeVisible();
  await expect(modal.getByText(audio.name)).toBeVisible();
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
