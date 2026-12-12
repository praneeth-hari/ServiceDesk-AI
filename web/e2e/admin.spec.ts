import { randomInt } from 'node:crypto';
import { ACCOUNTS, expect, signIn, signOut, submitLogin, test, unique } from './fixtures';

test.describe('user administration', () => {
  test('adds a user and promotes them to agent', async ({ page }) => {
    const id = unique();
    const account = { email: `added-${id}@example.com`, password: `E2ePassword-${id}`, fullName: `Added ${id}` };

    await signIn(page, ACCOUNTS.admin);
    await page.goto('/users');
    await page.getByRole('button', { name: '+ Add user' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add user' });
    await dialog.getByLabel('Full name').fill(account.fullName);
    await dialog.getByLabel('Email').fill(account.email);
    await dialog.getByLabel(/Password/).fill(account.password);
    await dialog.getByRole('button', { name: 'Create user' }).click();
    await expect(dialog).toHaveCount(0);

    await page.getByLabel('Search users').fill(account.email);
    const saved = page.waitForResponse((res) => res.request().method() === 'PATCH' && /\/users\/\d+\/role/.test(res.url()));
    await page.getByLabel(`Role for ${account.fullName}`).selectOption('agent');
    expect((await saved).status()).toBe(200);
    await signOut(page);

    await signIn(page, account);
    await expect(page.getByRole('link', { name: 'Reports' })).toBeVisible();
  });

  test('refuses an email that is already in use', async ({ page }) => {
    await signIn(page, ACCOUNTS.admin);
    await page.goto('/users');
    await page.getByRole('button', { name: '+ Add user' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add user' });
    await dialog.getByLabel('Full name').fill('Someone Else');
    await dialog.getByLabel('Email').fill(ACCOUNTS.agent.email);
    await dialog.getByLabel(/Password/).fill(`E2ePassword-${unique()}`);
    await dialog.getByRole('button', { name: 'Create user' }).click();

    await expect(dialog.getByRole('alert')).toContainText('Email already in use');
  });

  test('a deactivated user can no longer sign in', async ({ page, api }) => {
    const account = await api.createUser('requester');

    await signIn(page, ACCOUNTS.admin);
    await page.goto('/users');
    await page.getByLabel('Search users').fill(account.email);
    const row = page.getByRole('row').filter({ hasText: account.email });
    await row.getByRole('button', { name: 'Deactivate' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Deactivate', exact: true }).click();
    await expect(row.getByRole('button', { name: 'Reactivate' })).toBeVisible();
    await signOut(page);

    await submitLogin(page, account.email, account.password);
    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe('holidays', () => {
  test('adds, renames and deletes a holiday', async ({ page }) => {
    // A far-off, random year, so no seeded or earlier holiday shares the date
    const year = 2040 + randomInt(50);
    const date = `${year}-0${1 + randomInt(9)}-1${randomInt(10)}`;
    const name = `Holiday ${unique()}`;
    const renamed = `${name} renamed`;

    await signIn(page, ACCOUNTS.admin);
    await page.goto('/holidays');
    await page.getByLabel('Date', { exact: true }).fill(date);
    await page.getByLabel('Name', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'Add holiday' }).click();
    const table = page.getByRole('table', { name: `${year} holidays table` });
    await expect(table).toContainText(name);

    await table.getByRole('button', { name: `Edit ${name}` }).click();
    await table.getByLabel('Edit holiday name').fill(renamed);
    await table.getByRole('button', { name: 'Save' }).click();
    await expect(table).toContainText(renamed);

    await table.getByRole('button', { name: `Delete ${renamed}` }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(page.getByText(renamed)).toHaveCount(0);
  });
});
