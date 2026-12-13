# JEE STUDY 2027 — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Two-Student Workspace Isolation**: All data resides under `/workspaces/{workspaceId}/...`. Access to any subcollection requires verified Google authentication (`email_verified == true`) AND membership proof via `/workspaces/{workspaceId}/members/$(request.auth.uid)`.
2. **Private Vault Isolation (PII & Secrets)**: `/workspaces/{workspaceId}/private/{uid}/vault/{docId}` is strictly readable and writable ONLY when `request.auth.uid == uid`. Study Buddy can NEVER read private checklists, private notes, hashed chat PINs, recovery keys, or account emails.
3. **Immutable Ownership & Server Timestamps**: `ownerUid` must equal `request.auth.uid` on create and remain unchanged on update. `createdAt` must equal `request.time` on create and remain immutable; `updatedAt` must equal `request.time` on update.
4. **Private Library & Private Test Attempt Scoping**: Library items with `scope == 'private'` and test attempts with `shareWithBuddy == false` are restricted to `resource.data.ownerUid == request.auth.uid`.
5. **Path ID & Volumetric Bounds**: All document IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars). Every string enforces explicit `.size()` limits to prevent storage exhaustion.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Read**: `GET /workspaces/jee2027_main` with `auth = null`.
2. **Unverified Email Write**: `CREATE /workspaces/jee2027_main/studySessions/s1` with `email_verified = false`.
3. **Cross-Student Private Vault Snooping**: Annu (`uid: annu_1`) reading `/workspaces/jee2027_main/private/riman_1/vault/pin`.
4. **Identity Spoofing on Session Create**: Annu creating a `studySession` with `ownerUid: "riman_1"`.
5. **Shadow Field Injection (Ghost Key)**: Creating a `Member` doc with extra field `isAdmin: true`.
6. **ID Poisoning**: Creating a document with a 300-character malformed ID containing spaces/slashes.
7. **Timestamp Forgery**: Creating a `ChatMessage` with a backdated client timestamp instead of `request.time`.
8. **Immutable Field Tampering**: Updating `ChatMessage.ownerUid` or `ChatMessage.createdAt`.
9. **Private Library Leak**: Study Buddy reading a `libraryItem` where `scope == "private"`.
10. **Non-Owner Message Delete-For-All Spoof**: Annu editing Riman's chat message `text` field (Tier 2 buddy may only toggle `pinned`).
11. **Oversized String Payload**: Submitting a `ChatMessage.text` exceeding 2000 characters.
12. **Non-Member Workspace Scraping**: External signed-in user listing `/workspaces/jee2027_main/messages`.
