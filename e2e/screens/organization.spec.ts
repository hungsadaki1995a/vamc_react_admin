import { expect, test } from '@playwright/test';
import { blockWrites } from '../support/guard';
import { SCREENS } from '../support/screens';
import { forceEnglish } from '../support/session';
import { activePanel, openMenu, topModal } from '../support/shell';

// CNT017: a leader needs a name and gender, a partner needs a partner group.
for (const entry of [
  {
    code: 'A07100500',
    title: 'Position (VN)',
    tag: 'Gender',
    option: 'Female',
    value: 'F',
    section: 'BEXB',
  },
  {
    code: 'A07100600',
    title: 'Partner Name',
    tag: 'Partner Type',
    option: 'Domestic',
    value: 'DOMESTIC',
    section: 'PRTN',
  },
]) {
  test(`${entry.code} validates and submits the About section codes`, async ({ page }) => {
    const screen = SCREENS.find((s) => s.code === entry.code)!;
    await forceEnglish(page);
    const blocked = await blockWrites(page);
    const submissions: unknown[] = [];
    await page.route('**/api/v1/contents/about', async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      submissions.push(route.request().postDataJSON());
      await route.fulfill({ json: { status: 200, data: { pstNo: 'test' } } });
    });
    await page.goto('/members');
    await expect(page.locator('.icon-rail')).toBeVisible();
    await openMenu(page, screen.path);
    await activePanel(page).getByRole('button', { name: 'New', exact: true }).click();
    const modal = topModal(page);
    const register = modal.getByRole('button', { name: 'Register', exact: true });
    await modal.getByRole('textbox', { name: entry.title, exact: true }).fill('QA');
    await register.click();
    await expect(modal.getByText(`${entry.tag} is required.`)).toBeVisible();
    if (entry.tag === 'Gender') {
      await expect(modal.getByText('Name (VN) is required.')).toBeVisible();
      await modal.getByRole('textbox', { name: 'Name (VN)' }).fill('QA Leader');
    }
    expect(submissions).toHaveLength(0);
    await modal.getByRole('combobox', { name: entry.tag }).click();
    await page.locator('.ant-select-item-option').filter({ hasText: entry.option }).click();
    await register.click();
    await expect(modal).toBeHidden();
    expect(submissions).toEqual([
      expect.objectContaining({
        title: 'QA',
        section: entry.section,
        tag: entry.value,
        ...(entry.tag === 'Gender' ? { name: 'QA Leader' } : {}),
      }),
    ]);
    expect(blocked).toEqual([]);
  });
}
