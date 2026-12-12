import { ACCOUNTS, expect, signIn, signOut, test, unique } from './fixtures';

test.describe('ticket lifecycle', () => {
  test('goes from assignment to closure, and the history survives a reload', async ({ page, api }) => {
    const ticket = await api.createTicket(`Lifecycle ${unique()}`, 'The shared printer will not print.');
    const answer = `It is the printer on floor two ${unique()}`;
    const url = `/tickets/${ticket.id}`;

    await signIn(page, ACCOUNTS.agent);
    await page.goto(url);
    await page.getByRole('button', { name: 'Assign to me' }).click();
    await expect(page.getByText('Assigned to you')).toBeVisible();
    await expect(page.getByText('Open → In progress')).toBeVisible();
    await page.getByRole('button', { name: 'Waiting on requester' }).click();
    await expect(page.getByText('In progress → Waiting on requester')).toBeVisible();
    await signOut(page);

    await signIn(page, ACCOUNTS.requester);
    await page.goto(url);
    await expect(page.getByText('Waiting for your reply.')).toBeVisible();
    await page.getByLabel('Add reply').fill(answer);
    await page.getByRole('button', { name: 'Post', exact: true }).click();
    await expect(page.getByText(answer)).toBeVisible();
    await signOut(page);

    await signIn(page, ACCOUNTS.agent);
    await page.goto(url);
    await page.getByRole('button', { name: 'Resume' }).click();
    await expect(page.getByText('Waiting on requester → In progress')).toBeVisible();
    await page.getByRole('button', { name: 'Resolve', exact: true }).click();
    await expect(page.getByText('In progress → Resolved')).toBeVisible();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByRole('button', { name: 'Confirm close?' }).click();
    await expect(page.getByText('Resolved → Closed')).toBeVisible();

    await page.reload();
    await expect(page.getByText('Resolved → Closed')).toBeVisible();
    await expect(page.getByText(answer)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Reopen' })).toHaveCount(0);
  });

  test('an admin assigns a ticket to an agent', async ({ page, api }) => {
    const ticket = await api.createTicket(`Assignment ${unique()}`, 'Need access to the finance share.');

    await signIn(page, ACCOUNTS.admin);
    await page.goto(`/tickets/${ticket.id}`);
    await page.getByLabel('Select active agent').selectOption({ label: ACCOUNTS.agent.fullName });
    await page.getByRole('button', { name: 'Assign', exact: true }).click();

    await expect(page.getByText('Open → In progress')).toBeVisible();
    await page.reload();
    await expect(page.getByRole('definition').filter({ hasText: ACCOUNTS.agent.fullName })).toBeVisible();
  });
});
