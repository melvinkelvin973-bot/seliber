# Seliber Phase 1 Security Specification

## Data Invariants
1. A user document (`/users/{uid}`) is readable only by its owner (`uid == request.auth.uid`) or an admin.
2. Users cannot change their `country`, `currency`, `plan`, or `affiliateCode` after account creation — only admin can change country/currency.
3. Users cannot escalate their privileges (`role`, `isAdmin`, shadow keys) or write directly to `/admins/{uid}`.
4. Books uploaded by normal creators always start with `status == "pending"` and cannot self-approve to `"approved"`.
5. Only `"approved"` books are visible in public catalog reads and list queries. Creators can also read their own pending/unpublished books; admins can read all books.
6. Creators cannot tamper with `salesCount`, `ratingAvg`, `ratingCount`, or `isOfficial`.
7. Book files and covers store only storage **paths** (`books/...`, `covers/...`), never raw URLs.
8. Paid orders and purchases cannot be forged from the browser. Only Cloud Functions (Admin SDK) or verified free-book purchases (`basePriceMinor == 0` verified via `get()`) can create purchase entitlements.
9. Country settings (`GH`, `NG`) and `exchangeRate` are publicly readable so prices render in the viewer's currency, but writable only by admin.
10. All string fields enforce explicit `.size()` limits and all document IDs match `^[a-zA-Z0-9_-]+$`.
11. All client-written timestamps must equal `request.time`.

## Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Self-Admin Injection**: `users/{uid}` create payload with extra key `isAdmin: true`.
2. **Country Tampering**: `users/{uid}` update changing `country: "GH"` to `"NG"` or `currency: "GHS"` to `"NGN"`.
3. **Plan Spoofing**: `users/{uid}` update changing `plan: "free"` to `"pro"`.
4. **Cross-User PII Read**: Authenticated User A reading `users/{userB}` (`email`, `city`, `country`).
5. **Email Spoof Admin Bypass**: User with `email: "melvinkelvin973@gmail.com"` and `email_verified: false` accessing `/settings/GH` write.
6. **Book Self-Approval (Create)**: Creator creating `/books/{bookId}` with `status: "approved"`.
7. **Book Self-Approval (Update)**: Creator updating `/books/{bookId}` from `"pending"` to `"approved"`.
8. **Sales Count Forgery**: Creator updating `/books/{bookId}` with `salesCount: 999`.
9. **Paid Purchase Forgery**: Buyer writing `/purchases/{id}` for a book where `basePriceMinor > 0`.
10. **Order Tampering**: Buyer updating `/orders/{id}` to `status: "paid"`.
11. **ID Poisoning**: Creating `/books/{1500-char-junk-id}` or special characters in document ID.
12. **Shadow Field Update**: Updating `/books/{bookId}` with whitelisted fields plus `verifiedBadge: true`.
