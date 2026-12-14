# Security Specification — Team Terminator Portfolio

## 1. Data Invariants
1. **Project Integrity**: Every `/projects/{projectId}` document can only be created by an authenticated, email-verified Team Lead (`isAdmin()`) or active Approved Member (`isTeamMember()`), and `authorUid` must strictly match `request.auth.uid`.
2. **No PII Exposure on Public Projects**: `/projects/{projectId}` documents never contain `email` or credentials; only display name, role, and UID are stored.
3. **Strict URL & Array Bounds**: `liveUrl` must match `^https?://.+`, `screenshots` is capped at `<= 6`, `bulletPoints` at `<= 8`, and `techStack` at `<= 8`, with element type checks.
4. **Member Request Privacy & Workflow Lock**: `/memberRequests/{requestId}` documents are readable only by the applicant (`applicantUid == request.auth.uid`) or `isAdmin()`. Applicants can only create requests with `status == 'pending'`. Only `isAdmin()` can transition `status` to `'approved'` or `'rejected'`, and terminal states cannot be altered by non-admins.
5. **Privilege Escalation Prevention**: Only `isAdmin()` can write to `/approvedMembers/{memberId}` or `/admins/{adminId}`. Members cannot self-approve or elevate `role` to `'admin'`.
6. **Public Profile Isolation & Ownership**: `/profiles/{profileId}` documents never contain `email` or credentials (`hasOnly([...])`), and active team members can only edit their own `profileId == request.auth.uid` without altering `role` or `status`.
7. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time`, and `createdAt` and `authorUid` remain immutable on updates.

## 2. Dirty Dozen Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated write to `/projects/p1`.
2. Unverified email user writing to `/projects/p1`.
3. Non-member user creating a project with `authorUid` matching their UID.
4. Member spoofing `authorUid` to another member's UID.
5. Member injecting a shadow field `isVerified: true` on `/projects/p1`.
6. Member passing `javascript:alert(1)` in `liveUrl`.
7. Member passing 10 screenshots (> 6 limit) or non-string array element.
8. Non-admin reading another user's `/memberRequests/{requestId}` (PII leak).
9. Applicant creating `/memberRequests/{requestId}` directly with `status: "approved"`.
10. Applicant updating their own `/memberRequests/{requestId}` to `status: "approved"`.
11. Non-admin writing to `/approvedMembers/m1` or `/profiles/m1` to grant themselves `role: "admin"`.
12. Member modifying `createdAt` or `authorUid` during a project update.

