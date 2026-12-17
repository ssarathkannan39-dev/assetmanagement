import { expect, test } from '@playwright/test';
import { apiCall, closeContexts, openRoleContext, roleInfo } from './role-fixtures.js';

const unique = (prefix) => `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;

test('People supports inventory-only accounts, duplicate merges, and audited impersonation', async ({ browser }) => {
  const { context, page } = await openRoleContext(browser, 'superadmin');
  const targetName = unique('Merge survivor');
  const sourceName = unique('Merge duplicate');
  const targetEmail = `${targetName.toLowerCase().replaceAll(' ', '.')}@test.invalid`;
  const sourceEmail = `${sourceName.toLowerCase().replaceAll(' ', '.')}@test.invalid`;
  try {
    await page.goto('/users');
    await page.getByRole('button', { name: 'Create user' }).click();
    const inventoryName = unique('Inventory only');
    await page.getByLabel('Full name').fill(inventoryName);
    const inventoryEmail = `inventory-${Date.now()}@test.invalid`;
    await page.getByLabel('Email / username').fill(inventoryEmail);
    await page.getByLabel('This person can log in').uncheck();
    const createResponse = page.waitForResponse((response) => response.url().endsWith('/api/users') && response.request().method() === 'POST');
    await page.getByRole('button', { name: 'Create user' }).last().click();
    expect((await createResponse).status()).toBe(201);
    const lookup = await apiCall(context, 'superadmin', 'get', `/users?search=${encodeURIComponent(inventoryEmail)}`);
    expect(lookup.status()).toBe(200);
    expect((await lookup.json()).users[0].loginEnabled).toBe(false);
    const loginAttempt = await apiCall(context, 'superadmin', 'post', '/auth/login', { email: inventoryEmail, password: 'AnyPassword!234' });
    expect(loginAttempt.status()).toBe(401);

    const institutionId = roleInfo('superadmin').institutionId;
    const targetResponse = await apiCall(context, 'superadmin', 'post', '/users', { name: targetName, email: targetEmail, password: 'BrowserTest!234', institutionId });
    const sourceResponse = await apiCall(context, 'superadmin', 'post', '/users', { name: sourceName, email: sourceEmail, password: 'BrowserTest!234', institutionId });
    const recipientName = unique('Transfer recipient');
    const recipientEmail = `${recipientName.toLowerCase().replaceAll(' ', '.')}@test.invalid`;
    const recipientResponse = await apiCall(context, 'superadmin', 'post', '/users', { name: recipientName, email: recipientEmail, password: 'BrowserTest!234', institutionId });
    expect(targetResponse.status()).toBe(201);
    expect(sourceResponse.status()).toBe(201);
    expect(recipientResponse.status()).toBe(201);
    const target = (await targetResponse.json()).user;
    const recipient = (await recipientResponse.json()).user;
    const assetResponse = await apiCall(context, 'admin', 'post', '/assets', { name: unique('Merge assigned asset'), category: 'Laptop' });
    const asset = (await assetResponse.json()).asset;
    const checkout = await apiCall(context, 'admin', 'post', '/assignments/checkout', { assetId: asset._id, assignedTo: { name: sourceName, email: sourceEmail } });
    expect(checkout.status()).toBe(201);

    await page.reload();
    await page.getByLabel(`Select ${targetName}`).check();
    await page.getByLabel(`Select ${sourceName}`).check();
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: /Merge selected/ }).click();
    await expect.poll(async () => {
      const result = await apiCall(context, 'superadmin', 'get', `/users?search=${encodeURIComponent(sourceEmail)}`);
      return (await result.json()).users[0]?.deletedAt != null;
    }).toBe(true);
    const assigned = await apiCall(context, 'superadmin', 'get', `/users/${target.id}/assigned-items`);
    expect((await assigned.json()).assets.some((item) => item.assignedTo.email === targetEmail)).toBe(true);

    await page.reload();
    const targetRow = page.getByRole('row').filter({ hasText: targetName });
    page.once('dialog', (dialog) => dialog.accept(recipientEmail));
    await targetRow.getByRole('button', { name: 'Transfer' }).click();
    await expect.poll(async () => {
      const result = await apiCall(context, 'superadmin', 'get', `/users/${recipient.id}/assigned-items`);
      return (await result.json()).assets.length;
    }).toBe(1);

    await page.reload();
    const refreshedTargetRow = page.getByRole('row').filter({ hasText: targetName });
    page.once('dialog', (dialog) => dialog.accept('E2E support review for user access issue'));
    await refreshedTargetRow.getByRole('button', { name: 'Login as' }).click();
    await expect(page.getByText(`Impersonating ${targetName}`)).toBeVisible();
    await page.getByRole('button', { name: 'Return to administrator' }).click();
  } finally {
    await closeContexts(context);
  }
});
