import { randomBytes } from 'node:crypto';
import { expect, test as base, type APIRequestContext, type Page } from '@playwright/test';

export type Role = 'requester' | 'agent' | 'admin';

export interface Account {
  email: string;
  password: string;
  fullName: string;
}

// The demo accounts created by app/scripts/seed_demo.py (see app/core/demo.py).
// They exist only in the throwaway database the test server builds.
export const ACCOUNTS: Record<Role, Account> = {
  requester: { email: 'requester@example.com', password: 'RequesterPassword123!', fullName: 'Ravi Requester' },
  agent: { email: 'agent@example.com', password: 'AgentPassword123!', fullName: 'Asha Agent' },
  admin: { email: 'admin@example.com', password: 'AdminPassword123!', fullName: 'System Admin' },
};

/** A value no other test or retry will produce. */
export const unique = () => randomBytes(5).toString('hex');

export async function signIn(page: Page, account: Account) {
  await page.goto('/login');
  await submitLogin(page, account.email, account.password);
  // Not always /tickets: after a sign-out the app returns to the page that was open before
  await page.waitForURL((url) => url.pathname !== '/login');
}

export async function submitLogin(page: Page, email: string, password: string) {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

export async function signOut(page: Page) {
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForURL('**/login');
}

/** Sets up test data through the real API, so each test owns what it changes. */
export class Api {
  private tokens = new Map<string, string>();

  constructor(private request: APIRequestContext) {}

  private async headers(account: Account) {
    let token = this.tokens.get(account.email);
    if (!token) {
      const res = await this.request.post('/api/v1/auth/login', {
        data: { email: account.email, password: account.password },
      });
      expect(res.status(), `sign in ${account.email}`).toBe(200);
      token = (await res.json()).access_token as string;
      this.tokens.set(account.email, token);
    }
    return { Authorization: `Bearer ${token}` };
  }

  private async send<T>(method: 'post' | 'patch', path: string, data: unknown, as: Account): Promise<T> {
    const res = await this.request[method](`/api/v1${path}`, { data, headers: await this.headers(as) });
    expect(res.ok(), `${method.toUpperCase()} ${path} returned ${res.status()}`).toBeTruthy();
    return (await res.json()) as T;
  }

  createTicket(title: string, description: string, as: Account = ACCOUNTS.requester) {
    return this.send<{ id: number }>('post', '/tickets', { title, description, category: 'network' }, as);
  }

  setStatus(ticketId: number, status: string, as: Account = ACCOUNTS.agent) {
    return this.send('patch', `/tickets/${ticketId}/status`, { status }, as);
  }

  async createUser(role: Role): Promise<Account> {
    const id = unique();
    const account = { email: `e2e-${id}@example.com`, password: `E2ePassword-${id}`, fullName: `E2E User ${id}` };
    await this.send(
      'post',
      '/users',
      { email: account.email, full_name: account.fullName, password: account.password, role },
      ACCOUNTS.admin,
    );
    return account;
  }
}

export const test = base.extend<{ api: Api }>({
  // Named provide, not use, so the React hooks lint rule does not mistake it for a hook
  api: async ({ request }, provide) => {
    await provide(new Api(request));
  },
});

export { expect };
