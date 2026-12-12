import { ACCOUNTS, expect, signIn, test, unique } from './fixtures';

test.describe('authorization', () => {
  test("a requester cannot open another person's ticket", async ({ page, api }) => {
    const owner = await api.createUser('requester');
    const title = `Private ticket ${unique()}`;
    const ticket = await api.createTicket(title, 'Only the person who raised this may read it.', owner);

    await signIn(page, ACCOUNTS.requester);
    await page.goto(`/tickets/${ticket.id}`);

    await expect(page.getByRole('heading', { name: 'Ticket not found' })).toBeVisible();
    await expect(page.getByText(title)).toHaveCount(0);
  });

  test('internal notes stay hidden from the requester', async ({ page, api }) => {
    const ticket = await api.createTicket(`Internal note ${unique()}`, 'Laptop fan is very loud.');
    const note = `Internal only ${unique()}`;
    const reply = `Public reply ${unique()}`;

    await signIn(page, ACCOUNTS.agent);
    await page.goto(`/tickets/${ticket.id}`);
    await page.getByLabel('Add reply').fill(reply);
    await page.getByRole('button', { name: 'Post', exact: true }).click();
    await expect(page.getByText(reply)).toBeVisible();
    await page.getByLabel('Add reply').fill(note);
    await page.getByLabel(/Internal note/).check();
    await page.getByRole('button', { name: 'Post', exact: true }).click();
    await expect(page.getByText(note)).toBeVisible();

    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.waitForURL('**/login');
    await signIn(page, ACCOUNTS.requester);
    await page.goto(`/tickets/${ticket.id}`);

    await expect(page.getByText(reply)).toBeVisible();
    await expect(page.getByText(note)).toHaveCount(0);
    await expect(page.getByLabel(/Internal note/)).toHaveCount(0);
  });

  test('an agent cannot open admin pages', async ({ page }) => {
    await signIn(page, ACCOUNTS.agent);
    for (const path of ['/users', '/holidays']) {
      await page.goto(path);
      await page.waitForURL('**/tickets');
    }
    await expect(page.getByRole('link', { name: 'Reports' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Users' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Holidays' })).toHaveCount(0);
  });
});
