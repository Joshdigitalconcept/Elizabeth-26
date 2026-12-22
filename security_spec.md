# Security Specification — Legal and Blessed '26

## 1. Data Invariants

1. **Private Wishes & Confirmations**: Public visitors can create documents in `birthday_wishes` and `gift_confirmations`, but can never `get`, `list`, `update`, or `delete` them.
2. **True Anonymity**: Whenever `isAnonymous == true`, the stored `name` must be strictly `'Anonymous'` so no sender identity is retained.
3. **Immutable Submissions**: Once created, `birthday_wishes` and `gift_confirmations` documents cannot be modified by anyone via client rules; only an authorized administrator can delete them.
4. **Strict Keys & Size Boundaries**: Every write enforces exact allowed keys (`hasAll` + `hasOnly`) and explicit string length limits synchronized with `firebase-blueprint.json` and frontend validation.
5. **Temporal Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time`.
6. **Verified Admin Access**: Admin privileges require `request.auth != null` and either a trusted document in `/admins/{uid}` or the verified bootstrapped admin email (`email_verified == true`). Public visitors can never write to `/admins`.
7. **Server-Side ImgBB Boundary**: ImgBB API keys and delete URLs never enter Firestore or the browser bundle; image uploads route through the authenticated Express endpoint.
8. **Safe Public Metadata**: `gallery_images` and `site_config/main` are readable by public visitors for display, and writable exclusively by authorized administrators. All URLs must use `https://`, `http://`, or relative `/src/assets/images/` paths (never `javascript:` or `data:`).

## 2. The "Dirty Dozen" Attack Payloads

1. **Public Read Scrape on Wishes**: Unauthenticated `list` on `/birthday_wishes` → `PERMISSION_DENIED`.
2. **Public Read Scrape on Gifts**: Unauthenticated `list` on `/gift_confirmations` → `PERMISSION_DENIED`.
3. **Shadow Field Injection on Wish**: Creating a wish with `{ name: "Ada", message: "HBD!", isAnonymous: false, createdAt: serverTimestamp, isVerified: true }` → `PERMISSION_DENIED`.
4. **Identity Leak on Anonymous Wish**: Creating a wish with `{ name: "Secret Sender", message: "HBD!", isAnonymous: true, createdAt: serverTimestamp }` → `PERMISSION_DENIED`.
5. **Client Timestamp Forgery**: Creating a wish with `createdAt: "2020-01-01T00:00:00Z"` → `PERMISSION_DENIED`.
6. **Denial-of-Wallet Oversized Message**: Creating a wish with a 5,000-character `message` → `PERMISSION_DENIED`.
7. **ID Poisoning on Wish**: Creating `/birthday_wishes/<200-char-junk-id>` or spaces/symbols → `PERMISSION_DENIED`.
8. **Wish Update Tampering**: Attempting `update` on `/birthday_wishes/{wishId}` even by a signed-in non-admin → `PERMISSION_DENIED`.
9. **Spoofed Unverified Admin Email**: Authenticated request with matching email string and `email_verified: false` reading `/birthday_wishes` → `PERMISSION_DENIED`.
10. **Self-Assigned Admin Escalation**: Authenticated non-admin writing to `/admins/{theirUid}` → `PERMISSION_DENIED`.
11. **Public Gallery Hijack**: Unauthenticated or non-admin `create`/`delete` on `/gallery_images/{id}` → `PERMISSION_DENIED`.
12. **Bank Details Tampering (`site_config`)**: Non-admin `update` on `/site_config/main` changing `accountNumber` → `PERMISSION_DENIED`.
