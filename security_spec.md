# Security Specification — Perpustakaan Stoik

## 1. Data Invariants
1. **Identity & RBAC Integrity**: Users cannot self-assign `staff` or `admin` roles on creation or update; new user profiles default strictly to `role == 'member'` and `status == 'active'`, except for the verified bootstrapped administrator (`galiharyosenos@gmail.com` with `email_verified == true`).
2. **PII Isolation**: User profiles containing `email` are readable only by the profile owner (`uid == request.auth.uid`) or verified Staff/Admin roles. Loans, reservations, and notifications never store user emails or phone numbers.
3. **Inventory & Circulation Atomicity**: Borrowing a book requires an existing book document with `availableCopies >= 1` and updates the book's `availableCopies` and `status` in synchronization with the new loan record.
4. **Terminal State Locking**: Once a `loan` reaches `status == 'returned'` or a `reservation` reaches `'fulfilled'` or `'cancelled'`, non-admin users cannot mutate it further.
5. **Temporal Integrity**: All `createdAt` and `updatedAt` audit fields must match `request.time` (`serverTimestamp()`), and `createdAt` is immutable after creation.
6. **Path & Size Guarding**: All document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), and every string and numeric field is strictly bounded.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Privilege Escalation (Create)**: Member creates `/users/{uid}` with `role: 'admin'`. -> `PERMISSION_DENIED`.
2. **Privilege Escalation (Update)**: Member updates `/users/{uid}` changing `role` to `'staff'` or `totalUnpaidFine` to `0`. -> `PERMISSION_DENIED`.
3. **Email Spoofing**: Unverified token (`email_verified: false`) with `email: 'galiharyosenos@gmail.com'` attempts admin book creation. -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Client creates a loan with an extra field `isVerified: true` or `bypassFine: true`. -> `PERMISSION_DENIED` (`keys().hasOnly(...)`).
5. **Identity Spoofing on Loan**: Member A creates `/loans/{id}` with `memberId: 'member_B'`. -> `PERMISSION_DENIED`.
6. **Orphaned Loan Creation**: Member creates `/loans/{id}` referencing a non-existent `bookId`. -> `PERMISSION_DENIED` (`exists()`).
7. **PII Blanket Read**: Member A attempts `get(/users/member_B)` to scrape email address. -> `PERMISSION_DENIED`.
8. **Query Scraping**: Member A attempts `list(/loans)` without filtering `memberId == request.auth.uid`. -> `PERMISSION_DENIED`.
9. **Terminal State Bypass**: Member updates a `returned` loan back to `active`. -> `PERMISSION_DENIED`.
10. **Self-Validation of Return**: Member updates `loans/{id}` directly to `status: 'returned'` or `finePaid: true`. -> `PERMISSION_DENIED`.
11. **Timestamp Tampering**: Client submits `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`. -> `PERMISSION_DENIED`.
12. **Resource Exhaustion / ID Poisoning**: Client writes to `/books/aaaa...` (>128 chars) or injects a 1MB `synopsis` string. -> `PERMISSION_DENIED`.
