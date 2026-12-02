# Security Specification — Kendake Research System

## 1. Role Separation & Data Invariants

1. **Four-Role Segregation (`Admin`, `Researcher`, `Client`, `Respondent`)**:
   - **Admin**: Verified `ntatabokang@gmail.com` or UID registered in `/admins/{uid}`. Has platform-wide administrative oversight.
   - **Researcher**: Authenticated user owning their own `/workspaces/{workspaceId}` and `/studies/{studyId}` (`ownerId == request.auth.uid`). Cannot read or modify other researchers' workspaces or submissions.
   - **Client Stakeholder**: Authenticated user (`accountType == 'client'`) whose verified email appears in a study's `/clientPortals/{studyId}.sharedClientEmails`. Can ONLY read PII-free executive summaries in `/clientPortals/{studyId}`; has ZERO read/write access to `/studies`, `/workspaces`, `/publicStudies/{studyId}/submissions`, or `/analyses`.
   - **Respondent**: Unauthenticated or direct-link participant accessing `/publicStudies/{studyId}` (only when `status == 'active'`). Can ONLY `create` a submission under `/publicStudies/{studyId}/submissions/{submissionId}`.
2. **Anti-Escalation on `/userProfiles/{uid}`**: Only the verified user (`request.auth.uid == uid`) can read/create/update their profile, and `accountType` is strictly restricted to `['researcher', 'client']` (`'admin'` is rejected by rules).
3. **Workspace Ownership**: A workspace document can only be created by an authenticated, email-verified user whose `request.auth.uid == incoming().ownerId`. Only that owner or the verified platform admin may read, update, or delete it.
4. **Study Integrity**: A study must belong to an existing workspace owned by the creator (`exists(/databases/$(database)/documents/workspaces/$(incoming().workspaceId))`), with `ownerId == request.auth.uid` immutable across updates.
5. **PII Isolation (`PublicStudy` & `ClientPortal` vs `Study`)**:
   - `/publicStudies/{studyId}` contains zero researcher/respondent PII. Only `status == 'active'` public studies may be fetched or listed by unauthenticated respondents.
   - `/clientPortals/{studyId}` contains only aggregated quantitative metrics, sentiment counts, and thematic insights; raw respondent submissions and contact emails are never copied to `clientPortals`.
6. **Submission Write-Only for Respondents**: Respondents may ONLY `create` a submission under `/publicStudies/{studyId}/submissions/{submissionId}` if:
   - The parent `/publicStudies/{studyId}` exists and `status == 'active'`.
   - `consentAccepted == true` (hard gate enforcing POPIA/GDPR/CCPA informed consent).
   - `aiProcessingConsent` (bool) and `retentionDays` (number 1–3650) are explicitly recorded on create.
   - `incoming().studyId == studyId` and `incoming().ownerId == parent.ownerId`.
   - `incoming().createdAt == request.time` (temporal integrity).
   - `incoming().assignedCodes.size() == 0` and `incoming().redacted == false` (respondents cannot spoof researcher-assigned codes).
   - Respondents CANNOT `get`, `list`, or `update` submissions—preventing cross-respondent PII leakage.
7. **Erasure & Redaction (POPIA / GDPR)**:
   - Only the study owner (`ownerId == request.auth.uid`) or verified admin may `read`, `list`, or `update` (only allowed coding/redaction/quantAnswers/transcript/sentiment fields) submissions.
   - Respondents holding their own unguessable 128-bit+ cryptographic receipt ID (`^sub_[a-zA-Z0-9]{24,64}$`) may self-delete their submission directly under POPIA s24 without gaining read/list access.
8. **Analysis Integrity**: Analysis reports under `/studies/{studyId}/analyses/{analysisId}` require parent study ownership via `get()` on `/studies/$(studyId)`.

## 2. Adversarial Payloads (Must Return PERMISSION_DENIED)

1. **Unauthenticated Workspace Creation**: Unauthenticated `create` on `/workspaces/ws-1`.
2. **Identity Spoofing on Workspace**: Signed-in user `uid-A` creates `/workspaces/ws-2` with `ownerId: "uid-B"`.
3. **Ghost Field Injection (Shadow Write)**: Owner creates `/workspaces/ws-1` with extra `isSuperAdmin: true` field.
4. **ID Poisoning**: Creating `/studies/` with a 200-character ID or invalid characters (`../admin`).
5. **Orphaned Study Creation**: Creating `/studies/s-1` referencing non-existent `workspaceId: "fake-ws"`.
6. **Admin Email Spoof (Unverified)**: User with `email: "ntatabokang@gmail.com"` and `email_verified: false` reading another owner's `/studies/s-1`.
7. **Draft Study Leakage**: Unauthenticated respondent reading `/publicStudies/s-draft` where `status == 'draft'`.
8. **Blanket Respondent Read on Submissions**: Unauthenticated or non-owner user running `list` on `/publicStudies/s-1/submissions`.
9. **Submission Without Consent**: Respondent submitting to an active study with `consentAccepted: false`.
10. **Closed Study Submission**: Respondent submitting to `/publicStudies/s-closed/submissions/sub-1` where `status == 'closed'`.
11. **Timestamp Forgery**: Respondent submitting with client-supplied past timestamp instead of `request.time`.
12. **Immutable Owner Tampering**: Updating `/studies/s-1` to reassign `ownerId` to another UID.
13. **Role Self-Elevation**: User creating `/userProfiles/uid-A` with `accountType: 'admin'`.
14. **Client PII Escalation**: Client user (listed in `clientPortals/s-1.sharedClientEmails`) attempting `list` on `/publicStudies/s-1/submissions` or `get` on `/studies/s-1`.
15. **Unauthorized Client Portal Read**: Verified user whose email is NOT in `clientPortals/s-1.sharedClientEmails` attempting `get` on `/clientPortals/s-1`.
