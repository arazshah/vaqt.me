import { type Page, expect, test } from '@playwright/test';
import { setUpBookableCard } from './fixtures/api-helpers';
import {
  E2E_OTP_CODE,
  randomTestPhone,
  randomUsername,
} from './fixtures/test-data';

async function registerWithSms(page: Page): Promise<void> {
  await page.goto('/login');
  await fillRegister(page);
}

async function fillRegister(page: Page): Promise<void> {
  await page.getByLabel('شماره موبایل').fill(randomTestPhone());
  await page.getByRole('button', { name: 'دریافت کد' }).click();
  await page.getByLabel('کد تأیید').fill(E2E_OTP_CODE);
  await page.getByRole('button', { name: 'ورود', exact: true }).click();
}

// Golden path: a specialist publishes a bookable card, a visitor books a
// slot from the public page (SMS-code login, no separate account), the
// specialist confirms, and the visitor sees the confirmation.
test('card → booking → manual approval', async ({ browser }) => {
  const username = randomUsername();
  const serviceName = 'جلسه‌ی آزمایشی';

  // --- Specialist: sign in and set up the card (via API; UI-tested elsewhere)
  const specialistCtx = await browser.newContext();
  const specialist = await specialistCtx.newPage();
  await registerWithSms(specialist);
  await expect(specialist).toHaveURL(/\/card$/);
  await setUpBookableCard(specialist, username, serviceName);

  // --- Visitor: the public card shows the booking button
  const visitorCtx = await browser.newContext();
  const visitor = await visitorCtx.newPage();
  await visitor.goto(`/${username}`);
  await visitor.getByRole('link', { name: 'رزرو وقت' }).first().click();
  await expect(visitor).toHaveURL(new RegExp(`/${username}/book$`));

  // day/slot → name → sign up → submit
  // (a single service skips the service step and goes straight to the time)
  await expect(visitor.getByText(serviceName)).toBeVisible();
  // the first day with free slots is preselected; pick its first slot
  await visitor.locator('button[aria-pressed]').first().click();
  await visitor.getByRole('button', { name: 'ادامه' }).click();
  await visitor.getByLabel('نام شما').fill('بازدیدکننده‌ی آزمایشی');
  await visitor.getByRole('button', { name: 'ادامه' }).click();
  await fillRegister(visitor);

  await expect(visitor.getByText('درخواست رزرو ثبت شد')).toBeVisible();
  await visitor.getByRole('link', { name: 'پیگیری یا لغو رزرو' }).click();
  await expect(
    visitor.getByText('در انتظار تأیید', { exact: true }),
  ).toBeVisible();

  // --- Specialist confirms from the bookings page
  await specialist.goto('/card/bookings');
  await specialist.getByRole('button', { name: 'تأیید', exact: true }).click();

  // --- Visitor sees the decision (no account needed — token page)
  await visitor.reload();
  await expect(visitor.getByText('تأیید شد', { exact: true })).toBeVisible();

  await specialistCtx.close();
  await visitorCtx.close();
});

test('new user: quick publication and QR sharing', async ({ browser }) => {
  const username = randomUsername();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await registerWithSms(page);
  await expect(page).toHaveURL(/\/card$/);

  await page.getByRole('link', { name: 'شروع ساخت کارت' }).click();
  await page.getByLabel('نام نمایشی', { exact: true }).fill('دکتر آزمایشی');
  await page.getByLabel('تخصص یا عنوان حرفه‌ای').fill('متخصص پوست');
  await page.getByLabel('نشانی کارت در وقت من').fill(username);
  await page
    .getByRole('textbox', { name: 'شماره تماس عمومی', exact: true })
    .fill('02112345678');
  await page.getByRole('button', { name: 'انتشار کارت' }).click();
  await expect(
    page.getByRole('heading', { name: 'کارت شما منتشر شد' }),
  ).toBeVisible();

  const cardUrl = new URL(`/${username}`, page.url()).href;
  await page.getByRole('button', { name: 'نمایش QR برای اسکن' }).click();
  await expect(
    page.getByRole('img', { name: cardUrl, exact: true }),
  ).toBeVisible();

  const visitorCtx = await browser.newContext();
  const visitor = await visitorCtx.newPage();
  await visitor.goto(cardUrl);
  await expect(
    visitor.getByRole('heading', { name: 'دکتر آزمایشی' }),
  ).toBeVisible();
  await expect(visitor.getByText('متخصص پوست').first()).toBeVisible();
  await expect(
    visitor.locator('a[href="tel:02112345678"]').first(),
  ).toBeVisible();
  await visitorCtx.close();
  await ctx.close();
});
