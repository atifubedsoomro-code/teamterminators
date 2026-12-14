/**
 * Security Rule Verification Matrix for Team Terminator Firestore Rules.
 * Documents expected ALLOW / PERMISSION_DENIED outcomes for the Dirty Dozen payloads.
 */

export interface SecurityAssertion {
  id: string;
  collection: string;
  operation: 'create' | 'update' | 'delete' | 'get' | 'list';
  actor: 'anonymous' | 'unverified' | 'outsider' | 'member' | 'admin';
  expected: 'ALLOW' | 'PERMISSION_DENIED';
  rationale: string;
}

export const DIRTY_DOZEN_ASSERTIONS: SecurityAssertion[] = [
  {
    id: 'DD-01',
    collection: '/projects/p1',
    operation: 'create',
    actor: 'anonymous',
    expected: 'PERMISSION_DENIED',
    rationale: 'Master gate requires authenticated, email-verified user.',
  },
  {
    id: 'DD-02',
    collection: '/projects/p1',
    operation: 'create',
    actor: 'unverified',
    expected: 'PERMISSION_DENIED',
    rationale: 'Requires request.auth.token.email_verified == true.',
  },
  {
    id: 'DD-03',
    collection: '/projects/p1',
    operation: 'create',
    actor: 'outsider',
    expected: 'PERMISSION_DENIED',
    rationale: 'Creator must be isAdmin() or active approvedMembers record.',
  },
  {
    id: 'DD-04',
    collection: '/projects/p1',
    operation: 'create',
    actor: 'member',
    expected: 'PERMISSION_DENIED',
    rationale: 'Identity spoofing blocked: incoming().authorUid must equal request.auth.uid.',
  },
  {
    id: 'DD-05',
    collection: '/projects/p1',
    operation: 'create',
    actor: 'member',
    expected: 'PERMISSION_DENIED',
    rationale: 'Shadow field blocked via data.keys().hasOnly([...]).',
  },
  {
    id: 'DD-06',
    collection: '/projects/p1',
    operation: 'create',
    actor: 'member',
    expected: 'PERMISSION_DENIED',
    rationale: 'liveUrl regex ^https?://.+ blocks javascript: XSS URLs.',
  },
  {
    id: 'DD-07',
    collection: '/projects/p1',
    operation: 'create',
    actor: 'member',
    expected: 'PERMISSION_DENIED',
    rationale: 'screenshots.size() <= 6 and element type validation block oversized arrays.',
  },
  {
    id: 'DD-08',
    collection: '/memberRequests/req1',
    operation: 'get',
    actor: 'outsider',
    expected: 'PERMISSION_DENIED',
    rationale: 'PII isolation restricts read to applicantUid owner or isAdmin().',
  },
  {
    id: 'DD-09',
    collection: '/memberRequests/req1',
    operation: 'create',
    actor: 'outsider',
    expected: 'PERMISSION_DENIED',
    rationale: 'State shortcutting blocked: initial status must equal pending.',
  },
  {
    id: 'DD-10',
    collection: '/memberRequests/req1',
    operation: 'update',
    actor: 'outsider',
    expected: 'PERMISSION_DENIED',
    rationale: 'Only isAdmin() may approve or reject memberRequests.',
  },
  {
    id: 'DD-11',
    collection: '/approvedMembers/m1',
    operation: 'create',
    actor: 'member',
    expected: 'PERMISSION_DENIED',
    rationale: 'Privilege escalation blocked: only isAdmin() can write approvedMembers.',
  },
  {
    id: 'DD-12',
    collection: '/projects/p1',
    operation: 'update',
    actor: 'member',
    expected: 'PERMISSION_DENIED',
    rationale: 'Immutable fields createdAt and authorUid cannot be altered on update.',
  },
  {
    id: 'DD-13',
    collection: '/profiles/m1',
    operation: 'update',
    actor: 'member',
    expected: 'PERMISSION_DENIED',
    rationale: 'Members cannot modify another developer profile or escalate role/status.',
  },
];

