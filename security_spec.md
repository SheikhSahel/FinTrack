# Fintrack Firestore Security Specification

## 1. Data Invariants

1. **Root Isolation**: Every financial record resides under `/users/{uid}` where `{uid}` strictly equals `request.auth.uid`. Unauthenticated callers have zero access.
2. **No Cross-User Reads or Enumeration**: Listing `/users` is denied. Reading or listing any subcollection requires both path `uid == request.auth.uid` and `resource.data.userId == request.auth.uid`.
3. **Immutable Ownership & Identifiers**: `uid`, `userId`, `id`, and `createdAt` cannot be modified after creation.
4. **Strict Verified Identity for Writes**: Write operations require `request.auth.token.email_verified == true`.
5. **Relational Integrity**:
   - Subcollection documents require the parent `/users/{uid}` document to exist.
   - `transactions` require referenced `accountId` and `categoryId` documents under the same `/users/{uid}` namespace to exist.
   - `budgets` require the referenced `categoryId` document under the same `/users/{uid}` namespace to exist.
   - `recurringTransactions` require the referenced `categoryId` document (and optional `accountId` when provided) under `/users/{uid}` to exist.
   - `savingsGoals` enforce non-negative `currentAmount` and strictly positive `targetAmount`.
6. **Temporal & Structural Integrity**:
   - `createdAt == request.time` on creation.
   - `updatedAt == request.time` on creation and update.
   - Unknown/shadow fields are rejected via `keys().hasOnly(...)` on create and `diff().affectedKeys().hasOnly(...)` on update.

## 2. Adversarial Payloads ("Dirty Dozen"+)

1. **Cross-user profile read**: User B attempts `get /users/userA`. Expected: `PERMISSION_DENIED`.
2. **User collection enumeration**: Any signed-in user attempts `list /users`. Expected: `PERMISSION_DENIED`.
3. **Ownership spoofing on account create**: User A creates `/users/userA/accounts/acc1` with `userId: "userB"`. Expected: `PERMISSION_DENIED`.
4. **Ownership transfer on account update**: User A updates `/users/userA/accounts/acc1` changing `userId` to `"userB"`. Expected: `PERMISSION_DENIED`.
5. **Shadow field injection on profile create**: User A creates `/users/userA` with extra field `isAdmin: true`. Expected: `PERMISSION_DENIED`.
6. **Shadow field injection on update**: User A updates `/users/userA` adding `role: "admin"`. Expected: `PERMISSION_DENIED`.
7. **Unverified email write**: User A with `email_verified: false` creates `/users/userA/accounts/acc1`. Expected: `PERMISSION_DENIED`.
8. **ID poisoning**: User A creates `/users/userA/accounts/<200-char-invalid$id>`. Expected: `PERMISSION_DENIED`.
9. **Client-forged timestamp**: User A creates `/users/userA/transactions/tx1` with `createdAt` in the past instead of `serverTimestamp()`. Expected: `PERMISSION_DENIED`.
10. **Orphaned transaction reference**: User A creates `/users/userA/transactions/tx1` pointing to a nonexistent `accountId`. Expected: `PERMISSION_DENIED`.
11. **Negative transaction amount**: User A creates `/users/userA/transactions/tx1` with `amount: -50`. Expected: `PERMISSION_DENIED`.
12. **Value poisoning on whitelisted update field**: User A updates `/users/userA/budgets/b1` setting `limitAmount: "unlimited"` (wrong type). Expected: `PERMISSION_DENIED`.
13. **Cross-user savings goal read**: User B attempts `get /users/userA/savingsGoals/g1`. Expected: `PERMISSION_DENIED`.
14. **Negative savings goal saved amount**: User A creates `/users/userA/savingsGoals/g1` with `currentAmount: -10`. Expected: `PERMISSION_DENIED`.
15. **Orphaned recurring transaction category**: User A creates `/users/userA/recurringTransactions/r1` referencing a nonexistent `categoryId`. Expected: `PERMISSION_DENIED`.
