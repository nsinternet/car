# Security Specification — Ultimate Street Racer

## 1. Data Invariants
1. A `PlayerProfile` at `/users/{userId}` can only be read, created, or updated by the authenticated, email-verified user whose `request.auth.uid == userId`.
2. Zero PII (`email`, `phone`, `address`) is stored in `/users/{userId}` or `/leaderboard/{entryId}`.
3. `createdAt` is immutable and must equal `request.time` on document creation; `updatedAt` must equal `request.time` on creation and update.
4. Array sizes (`ownedCarIds <= 24`, `achievements <= 32`) and numeric bounds (`coins <= 100000000`, `score <= 10000000`, `topSpeedKmh <= 700`) are strictly enforced to prevent resource poisoning.
5. `LeaderboardEntry` documents at `/leaderboard/{entryId}` cannot impersonate another `uid`; `uid` is immutable after creation and updates may only modify score/telemetry fields when improving or updating the owner's entry.
6. All document IDs (`userId`, `entryId`) must satisfy `^[a-zA-Z0-9_\-]+$` and length `<= 128`.

## 2. The "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Profile Read**: Unauthenticated client attempts `get /users/user_1`.
2. **Cross-User Profile Read**: User `alice` attempts `get /users/bob`.
3. **Profile List Scraping**: Any user attempts `list /users`.
4. **Shadow Field Injection on Profile Create**: User `alice` creates `/users/alice` with extra ghost field `isAdmin: true`.
5. **Identity Spoofing on Profile Create**: User `alice` creates `/users/alice` with `uid: "bob"`.
6. **Unverified Email Write**: User `alice` with `email_verified: false` attempts to write `/users/alice`.
7. **Timestamp Forgery on Create**: User `alice` sets `createdAt` to a client timestamp instead of `request.serverTimestamp()`.
8. **Immutable Field Tampering on Update**: User `alice` attempts to change `createdAt` or `uid` on `/users/alice`.
9. **Oversized Array Poisoning**: User `alice` sends 50 items in `ownedCarIds` (exceeds max 24).
10. **Leaderboard Impersonation**: User `alice` creates `/leaderboard/entry_1` with `uid: "bob"`.
11. **Leaderboard Invalid Mode**: User `alice` creates `/leaderboard/entry_1` with `mode: "hacked_mode"`.
12. **Cross-User Leaderboard Delete**: User `alice` attempts to delete `/leaderboard/bob_track1`.
