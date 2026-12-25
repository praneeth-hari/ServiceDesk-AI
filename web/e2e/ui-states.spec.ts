import { ACCOUNTS, expect, signIn, test, unique } from './fixtures';

/** The ticket list request only, not /tickets/:id. */
const TICKET_LIST = /\/api\/v1\/tickets(\?.*)?$/;

test.describe('loading and errors', () => {
  test('shows placeholders until the ticket list arrives', async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(TICKET_LIST, async (route) => {
      await held;
      await route.continue();
    });

    await signIn(page, ACCOUNTS.agent);
    await expect(page.locator('.animate-pulse').first()).toBeVisible();
    release();
    await expect(page.locator('.animate-pulse')).toHaveCount(0);
  });

  test('offers a retry when the ticket list fails', async ({ page }) => {
    let failing = true;
    await page.route(TICKET_LIST, (route) =>
      failing ? route.fulfill({ status: 500, json: { detail: 'Something broke' } }) : route.continue(),
    );

    await signIn(page, ACCOUNTS.agent);
    await expect(page.getByRole('heading', { name: 'Unable to Load Tickets' })).toBeVisible();

    failing = false;
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.getByRole('heading', { name: 'Unable to Load Tickets' })).toHaveCount(0);
    await expect(page.getByText(/Showing \d+ tickets/)).not.toContainText('Showing 0 ');
  });

  test('says when a ticket does not exist', async ({ page }) => {
    await signIn(page, ACCOUNTS.agent);
    await page.goto('/tickets/99999999');
    await expect(page.getByRole('heading', { name: 'Ticket not found' })).toBeVisible();
    await page.getByRole('link', { name: /Back to tickets/ }).click();
    await page.waitForURL('**/tickets');
  });
});

test.describe('AI assist', () => {
  test('is shown as off when the server has no model', async ({ page, api }) => {
    const ticket = await api.createTicket(`Assist off ${unique()}`, 'Cannot open the VPN client.');
    await signIn(page, ACCOUNTS.agent);
    await page.goto(`/tickets/${ticket.id}`);
    await expect(page.getByTestId('ai-assist-card-disabled')).toContainText('Off');
  });

  test('inserts a drafted reply without posting it', async ({ page, api }) => {
    const ticket = await api.createTicket(`Assist draft ${unique()}`, 'Cannot open the VPN client.');
    const draft = `Please restart the VPN client ${unique()}`;
    // The model runs outside the app (Ollama), so both assist calls are mocked
    await page.route('**/api/v1/ai-assist/status', (route) =>
      route.fulfill({ json: { enabled: true, mode: 'ollama', model: 'mock-model' } }),
    );
    await page.route('**/api/v1/tickets/*/ai-assist', (route) =>
      route.fulfill({ json: { task: 'reply', reply: draft, model: 'mock-model', latency_ms: 1200 } }),
    );

    await signIn(page, ACCOUNTS.agent);
    await page.goto(`/tickets/${ticket.id}`);
    await page.getByRole('button', { name: 'Draft reply' }).click();
    await page.getByRole('button', { name: 'Insert into reply' }).click();

    await expect(page.getByLabel('Add reply')).toHaveValue(draft);
    await page.reload();
    await expect(page.getByLabel('Add reply')).toHaveValue('');
    await expect(page.getByText(draft)).toHaveCount(0);
  });
});

test.describe('phone-sized screen', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('navigates and signs out from the menu', async ({ page }) => {
    await signIn(page, ACCOUNTS.agent);
    await expect(page.getByRole('link', { name: 'Reports' })).toBeHidden();

    await page.getByRole('button', { name: 'Toggle navigation' }).click();
    await page.getByRole('link', { name: 'Reports' }).click();
    await page.waitForURL('**/reports');
    await expect(page.getByRole('heading', { name: 'Reports', level: 1 })).toBeVisible();

    await page.getByRole('button', { name: 'Toggle navigation' }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.waitForURL('**/login');
  });
});
