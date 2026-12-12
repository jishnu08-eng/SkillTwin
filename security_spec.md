# SkillTwin Firestore Security Specification

## 1. Data Invariants
1. A user document `/users/{userId}` can only be read, created, updated, or deleted by the authenticated owner (`request.auth.uid == userId`) with verified email (`request.auth.token.email_verified == true`).
2. Private contact PII (`/users/{userId}/private/contact`) is strictly isolated from public reads and accessible only to the owning user.
3. Student profiles (`/studentProfiles/{userId}`), Professional profiles (`/professionalProfiles/{userId}`), Career Twins (`/careerTwins/{userId}`), Learning Progress (`/learningProgress/{userId}`), and Conversations (`/conversations/{userId}`) are strictly keyed by `userId` and belong solely to `request.auth.uid`.
4. All user-owned sub-resource collections (`skills`, `education`, `experience`, `resumes`, `resumeAnalyses`, `certificates`, `githubRepositories`, `learningRoadmaps`, `learningTasks`, `internshipApplications`, `jobMatches`, `notifications`) enforce `incoming().userId == request.auth.uid` on create, immutable `userId` on update, and `resource.data.userId == request.auth.uid` on `get` and `list`.
5. Every string field enforces `.size()` limits, every ID variable enforces `isValidId()`, every timestamp uses `request.time`, and every `create`/`update` enforces strict `hasAll` / `hasOnly` / `affectedKeys().hasOnly` validation.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read on `/users/user_1`.
2. Authenticated user `user_2` reading `/users/user_1/private/contact`.
3. Authenticated user `user_2` listing `/certificates` without `userId == 'user_2'` scope.
4. Creating `/users/user_1` with `email_verified == false`.
5. Creating `/users/user_1` with a shadow field `isAdmin: true`.
6. Updating `/skills/skill_1` to change `userId` from `user_1` to `user_2`.
7. Creating `/certificates/cert_1` with `verificationStatus: "FakeStatus"`.
8. Creating `/studentProfiles/user_1` with a 5KB `userId` string (ID poisoning).
9. Updating `/internshipApplications/app_1` once `status == "Withdrawn"` (terminal state lock).
10. Creating `/experience/exp_1` with a client-forged `createdAt` timestamp instead of `request.time`.
11. Updating `/certificates/cert_1` with `affectedKeys` including `createdAt` (immutable field tampering).
12. Writing to any unmapped collection `/adminSecrets/1` (default-deny safety net).
