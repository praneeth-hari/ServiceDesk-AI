import { ACCOUNTS, expect, signIn, test, unique } from './fixtures';

test.describe('new ticket form', () => {
  test('requires a title, description and category', async ({ page }) => {
    await signIn(page, ACCOUNTS.requester);
    await page.goto('/tickets/new');
    await page.getByRole('button', { name: 'Create ticket' }).click();

    await expect(page.getByText('Title is required.')).toBeVisible();
    await expect(page.getByText('Description is required.')).toBeVisible();
    await expect(page.getByText('Please choose a category.')).toBeVisible();
    await expect(page).toHaveURL(/\/tickets\/new$/);
  });

  test('warns about a likely duplicate and lets it be dismissed', async ({ page, api }) => {
    const id = unique();
    const title = `Scanner ${id} jams on every page`;
    const description = `The scanner labelled ${id} in the mail room jams whenever paper is fed in.`;
    const existing = await api.createTicket(title, description);

    await signIn(page, ACCOUNTS.requester);
    await page.goto('/tickets/new');
    await page.getByLabel(/title/i).fill(title);
    await page.getByLabel(/description/i).fill(description);

    const warning = page.getByRole('status', { name: 'Duplicate ticket warning' });
    await expect(warning).toContainText(`Possible duplicate of ticket #${existing.id}`);
    await warning.getByRole('button', { name: 'Not a duplicate' }).click();
    await expect(page.getByText(`Possible duplicate of ticket #${existing.id}`)).toHaveCount(0);
  });
});

test.describe('ticket list', () => {
  test('searches by title and filters by status', async ({ page, api }) => {
    const id = unique();
    const openTitle = `Findme ${id} still open`;
    const startedTitle = `Findme ${id} being worked`;
    await api.createTicket(openTitle, 'First of two tickets for the search test.');
    const started = await api.createTicket(startedTitle, 'Second of two tickets for the search test.');
    await api.setStatus(started.id, 'in_progress');

    await signIn(page, ACCOUNTS.agent);
    await page.getByRole('button', { name: 'Table view' }).click();
    await page.getByLabel('Search tickets by title').fill(`Findme ${id}`);
    const rows = page.locator('table tbody tr');
    await expect(rows).toHaveCount(2);

    await page.getByLabel('Filter by status').selectOption('in_progress');
    await expect(rows).toHaveCount(1);
    await expect(rows).toContainText(startedTitle);
  });

  test('shows an empty state that can be cleared', async ({ page }) => {
    await signIn(page, ACCOUNTS.agent);
    await page.getByLabel('Search tickets by title').fill(`no-such-ticket-${unique()}`);
    await expect(page.getByRole('heading', { name: 'No Tickets Found' })).toBeVisible();

    await page.getByRole('button', { name: 'Clear Filters' }).click();
    await expect(page.getByRole('heading', { name: 'No Tickets Found' })).toHaveCount(0);
    await expect(page.getByLabel('Search tickets by title')).toHaveValue('');
  });
});
