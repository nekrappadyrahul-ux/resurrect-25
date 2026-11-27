# RKI V2 Security Specification & Threat Model

## 1. Data Invariants
1. Every document, analysis session, and saved knowledge item MUST belong to an authenticated, email-verified user (`request.auth.uid == userId && request.auth.token.email_verified == true`).
2. Users cannot read, list, update, or delete another user's profile, documents, sessions, or saved knowledge.
3. Document IDs (`userId`, `docId`, `sessionId`, `itemId`) must match `^[a-zA-Z0-9_-]+$` and be <= 128 characters.
4. `userId` and `createdAt` are immutable once created; timestamps (`createdAt`, `updatedAt`, `lastAccessedAt`) must match server `request.time`.
5. String sizes and array lengths are strictly bounded to prevent resource exhaustion and stay within Firestore's 1 MB document limit.
6. Unexpected or shadow fields are rejected via `keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update.

## 2. Adversarial "Dirty Dozen" Payloads
1. Unauthenticated write to `/users/u1/documents/doc1` -> PERMISSION_DENIED.
2. Unverified email (`email_verified: false`) attempting create/read -> PERMISSION_DENIED.
3. Cross-user read (`u2` reading `/users/u1/documents/doc1`) -> PERMISSION_DENIED.
4. Cross-user list (`/users/u1/sessions`) -> PERMISSION_DENIED.
5. Identity spoofing (`u1` writing `userId: 'u2'` inside `/users/u1/documents/doc1`) -> PERMISSION_DENIED.
6. Shadow field injection (`isAdmin: true` or `extraField: 123` on create) -> PERMISSION_DENIED.
7. Shadow update injection (updating `userId` or `createdAt` or an unknown key) -> PERMISSION_DENIED.
8. Path variable poisoning (`docId` containing spaces, slashes, or >128 chars) -> PERMISSION_DENIED.
9. Client timestamp forgery (`createdAt` set to a past timestamp instead of `request.time`) -> PERMISSION_DENIED.
10. Value type poisoning (`fileSize: "100"` instead of `int`, or `tags: [123]` instead of strings) -> PERMISSION_DENIED.
11. Oversized string payload (`title` > 240 chars or `content` > 40000 chars) -> PERMISSION_DENIED.
12. Root user collection listing (`/users`) -> PERMISSION_DENIED (PII isolation).
