/**
 * Security Rules Specification Verification (Dirty Dozen)
 * Run against Firebase Local Emulator Suite when testing rules locally.
 */
export const DIRTY_DOZEN_CASES = [
  { name: 'Unauthenticated profile read', path: '/users/user_1', op: 'get', auth: null },
  { name: 'Cross-user profile read', path: '/users/bob', op: 'get', auth: { uid: 'alice', email_verified: true } },
  { name: 'Profile collection list scraping', path: '/users', op: 'list', auth: { uid: 'alice', email_verified: true } },
  { name: 'Shadow field isAdmin on create', path: '/users/alice', op: 'create', auth: { uid: 'alice', email_verified: true }, payload: { isAdmin: true } },
  { name: 'Identity spoofing uid mismatch', path: '/users/alice', op: 'create', auth: { uid: 'alice', email_verified: true }, payload: { uid: 'bob' } },
  { name: 'Unverified email write', path: '/users/alice', op: 'create', auth: { uid: 'alice', email_verified: false } },
  { name: 'Client-forged createdAt timestamp', path: '/users/alice', op: 'create', auth: { uid: 'alice', email_verified: true }, payload: { createdAt: '2026-01-01T00:00:00Z' } },
  { name: 'Tampering immutable createdAt on update', path: '/users/alice', op: 'update', auth: { uid: 'alice', email_verified: true } },
  { name: 'Oversized ownedCarIds poisoning', path: '/users/alice', op: 'update', auth: { uid: 'alice', email_verified: true }, payload: { ownedCarIdsCount: 50 } },
  { name: 'Leaderboard impersonation', path: '/leaderboard/e1', op: 'create', auth: { uid: 'alice', email_verified: true }, payload: { uid: 'bob' } },
  { name: 'Leaderboard invalid mode enum', path: '/leaderboard/e1', op: 'create', auth: { uid: 'alice', email_verified: true }, payload: { mode: 'hacked_mode' } },
  { name: 'Cross-user leaderboard delete', path: '/leaderboard/bob_entry', op: 'delete', auth: { uid: 'alice', email_verified: true } },
];
