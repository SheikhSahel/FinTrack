/**
 * Firestore Security Rules Test Specification (Emulator-compatible).
 * Run with @firebase/rules-unit-testing against the Firestore emulator when configured locally.
 *
 * Documents the 12 adversarial payloads defined in security_spec.md.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOWED';
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Cross-user profile read',
    operation: 'get',
    path: 'users/userA',
    auth: { uid: 'userB', email: 'b@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'User collection enumeration',
    operation: 'list',
    path: 'users',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Ownership spoofing on account create',
    operation: 'create',
    path: 'users/userA/accounts/acc1',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { id: 'acc1', userId: 'userB', name: 'Checking', type: 'checking', balance: 100, currency: 'USD', isArchived: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Ownership transfer on account update',
    operation: 'update',
    path: 'users/userA/accounts/acc1',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { userId: 'userB' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow field injection on profile create',
    operation: 'create',
    path: 'users/userA',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { uid: 'userA', email: 'a@example.com', displayName: 'Alice', currency: 'USD', themePreference: 'dark', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Shadow field injection on update',
    operation: 'update',
    path: 'users/userA',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Unverified email write',
    operation: 'create',
    path: 'users/userA/accounts/acc1',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: false },
    payload: { id: 'acc1', userId: 'userA', name: 'Checking', type: 'checking', balance: 0, currency: 'USD', isArchived: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'ID poisoning on path variable',
    operation: 'create',
    path: `users/userA/accounts/${'a'.repeat(160)}$bad`,
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { id: 'bad', userId: 'userA', name: 'Checking', type: 'checking', balance: 0, currency: 'USD', isArchived: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Client-forged createdAt timestamp',
    operation: 'create',
    path: 'users/userA/transactions/tx1',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { id: 'tx1', userId: 'userA', accountId: 'acc1', categoryId: 'cat1', type: 'expense', amount: 25, currency: 'USD', description: 'Coffee', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Orphaned transaction reference',
    operation: 'create',
    path: 'users/userA/transactions/tx2',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { id: 'tx2', userId: 'userA', accountId: 'nonexistent', categoryId: 'cat1', type: 'expense', amount: 25, currency: 'USD', description: 'Coffee' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Negative transaction amount',
    operation: 'create',
    path: 'users/userA/transactions/tx3',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { id: 'tx3', userId: 'userA', accountId: 'acc1', categoryId: 'cat1', type: 'expense', amount: -50, currency: 'USD', description: 'Refund spoof' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Value poisoning on budget update',
    operation: 'update',
    path: 'users/userA/budgets/b1',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { limitAmount: 'unlimited' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 13,
    name: 'Cross-user savings goal read',
    operation: 'get',
    path: 'users/userA/savingsGoals/g1',
    auth: { uid: 'userB', email: 'b@example.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 14,
    name: 'Negative savings goal currentAmount',
    operation: 'create',
    path: 'users/userA/savingsGoals/g1',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { id: 'g1', userId: 'userA', name: 'Emergency Fund', targetAmount: 5000, currentAmount: -10, currency: 'USD', isActive: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 15,
    name: 'Orphaned recurring transaction category',
    operation: 'create',
    path: 'users/userA/recurringTransactions/r1',
    auth: { uid: 'userA', email: 'a@example.com', email_verified: true },
    payload: { id: 'r1', userId: 'userA', description: 'Rent', amount: 1500, currency: 'USD', type: 'expense', categoryId: 'nonexistent', frequency: 'monthly', isActive: true },
    expected: 'PERMISSION_DENIED',
  },
];
