import { idSchema } from '@/lib/validation';

/**
 * Centralized user-scoped Firestore path builders.
 * Every collection is strictly nested under users/{uid}.
 */
export function assertValidUid(uid: string): string {
  const parsed = idSchema.safeParse(uid);
  if (!parsed.success) {
    throw new Error('A valid authenticated user UID is required.');
  }
  return parsed.data;
}

export function assertValidDocId(docId: string): string {
  const parsed = idSchema.safeParse(docId);
  if (!parsed.success) {
    throw new Error('Document identifier contains invalid characters.');
  }
  return parsed.data;
}

export function userDocPath(uid: string): string {
  return `users/${assertValidUid(uid)}`;
}

export function accountsCollectionPath(uid: string): string {
  return `users/${assertValidUid(uid)}/accounts`;
}

export function accountDocPath(uid: string, accountId: string): string {
  return `${accountsCollectionPath(uid)}/${assertValidDocId(accountId)}`;
}

export function categoriesCollectionPath(uid: string): string {
  return `users/${assertValidUid(uid)}/categories`;
}

export function categoryDocPath(uid: string, categoryId: string): string {
  return `${categoriesCollectionPath(uid)}/${assertValidDocId(categoryId)}`;
}

export function transactionsCollectionPath(uid: string): string {
  return `users/${assertValidUid(uid)}/transactions`;
}

export function transactionDocPath(uid: string, transactionId: string): string {
  return `${transactionsCollectionPath(uid)}/${assertValidDocId(transactionId)}`;
}

export function budgetsCollectionPath(uid: string): string {
  return `users/${assertValidUid(uid)}/budgets`;
}

export function budgetDocPath(uid: string, budgetId: string): string {
  return `${budgetsCollectionPath(uid)}/${assertValidDocId(budgetId)}`;
}

export function savingsGoalsCollectionPath(uid: string): string {
  return `users/${assertValidUid(uid)}/savingsGoals`;
}

export function savingsGoalDocPath(uid: string, goalId: string): string {
  return `${savingsGoalsCollectionPath(uid)}/${assertValidDocId(goalId)}`;
}

export function recurringTransactionsCollectionPath(uid: string): string {
  return `users/${assertValidUid(uid)}/recurringTransactions`;
}

export function recurringTransactionDocPath(
  uid: string,
  recurringId: string
): string {
  return `${recurringTransactionsCollectionPath(uid)}/${assertValidDocId(recurringId)}`;
}
