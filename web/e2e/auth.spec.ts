import { ACCOUNTS, expect, signIn, submitLogin, test, unique } from './fixtures';

test.describe('password sign-in', () => {
  test('signs in with email and password', async ({ page }) => {
    await signIn(page, ACCOUNTS.agent);
    await expect(page.getByRole('heading', { name: 'Tickets', level: 1 })).toBeVisible();
    await expect(page.getByText(ACCOUNTS.agent.fullName).first()).toBeVisible();
  });

  test('rejects a wrong password', async ({ page }) => {
    await page.goto('/login');
    await submitLogin(page, `nobody-${unique()}@example.com`, 'not-the-password');
    await expect(page.getByRole('alert')).toHaveText('Invalid email or password.');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('pauses sign-in after repeated failures', async ({ page }) => {
    // The limit is per email and address, so an address nobody uses locks out no other test
    const email = `locked-${unique()}@example.com`;
    await page.goto('/login');
    for (let attempt = 1; attempt <= 6; attempt++) {
      const response = page.waitForResponse('**/api/v1/auth/login');
      await submitLogin(page, email, 'not-the-password');
      expect((await response).status()).toBe(attempt <= 5 ? 401 : 429);
    }
    await expect(page.getByRole('status')).toContainText('Too many sign-in attempts');
    await expect(page.getByRole('button', { name: 'Sign in (paused)' })).toBeDisabled();
  });

  test('returns to the requested page after signing in', async ({ page }) => {
    await page.goto('/tickets/new');
    await page.waitForURL('**/login');
    await submitLogin(page, ACCOUNTS.requester.email, ACCOUNTS.requester.password);
    await page.waitForURL('**/tickets/new');
    await expect(page.getByRole('heading', { name: 'New ticket' })).toBeVisible();
  });
});
