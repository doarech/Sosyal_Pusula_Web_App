# Security Specification — Sosyal Pusula Firestore Rules

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}` and its subcollections (`checkIns`, `dailyTasks`, `weeklyPlans`, `weeklyTasks`, `weeklyReviews`) belongs exclusively to `request.auth.uid == userId`. Cross-user reads, queries, writes, or deletes are unconditionally denied.
2. **Master Gate**: Subcollection records (`checkIns`, `dailyTasks`, `weeklyPlans`, `weeklyTasks`, `weeklyReviews`) cannot be created or modified unless the parent `/users/{userId}` account document exists (or is created in the same atomic batch via `existsAfter`).
3. **Key Whitelisting & Immutability**: Document creation requires exact required/allowed keys (`hasAll` + `hasOnly`). Identity fields (`uid`, `ownerId`, `id`, `createdAt`) cannot be mutated on updates.
4. **Temporal Integrity**: `createdAt` on create and `updatedAt` on create/update must equal `request.time` (server timestamp).
5. **Terminal State Locking**: Once a `weeklyPlans` document reaches `status == 'COMPLETED'`, it cannot transition back to `'ACTIVE'`.
6. **Bounded Strings & Arrays**: All strings have explicit `.size()` bounds and `askedQuestions` is capped at `<= 40` items with first-element type validation.

## 2. "Dirty Dozen" Attack Payloads (All Expected: `PERMISSION_DENIED`)
1. Unauthenticated read of `/users/userA/checkIns/1` -> `PERMISSION_DENIED`.
2. Cross-user read of `/users/userA` by `userB` -> `PERMISSION_DENIED`.
3. Cross-user list query on `/users/userA/checkIns` by `userB` -> `PERMISSION_DENIED`.
4. Identity spoofing on create: `userB` writes `/users/userB/checkIns/1` with `ownerId: 'userA'` -> `PERMISSION_DENIED`.
5. Ghost/shadow field injection on user profile create: adding `isAdmin: true` -> `PERMISSION_DENIED`.
6. Oversized document ID poisoning: `checkInId` exceeding 128 chars or containing invalid characters (`../bad`) -> `PERMISSION_DENIED`.
7. Client timestamp forgery: creating `/users/userA` with past/future `createdAt` instead of `request.time` -> `PERMISSION_DENIED`.
8. Unbounded array abuse: setting `askedQuestions` with 41 items -> `PERMISSION_DENIED`.
9. Immutable field tampering: updating `uid` or `createdAt` on `/users/userA` -> `PERMISSION_DENIED`.
10. Terminal state bypass: reverting `weeklyPlans` from `COMPLETED` back to `ACTIVE` -> `PERMISSION_DENIED`.
11. Value poisoning on `weeklyTasks` update: setting `isCompleted: "yes"` (string instead of bool) or `userReflection` > 1500 chars -> `PERMISSION_DENIED`.
12. Orphaned subcollection write: creating `/users/userA/checkIns/1` when `/users/userA` does not exist -> `PERMISSION_DENIED`.
