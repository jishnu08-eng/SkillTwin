// Security rule verification matrix for SkillTwin Firestore rules.
// Maps each Dirty Dozen payload from security_spec.md to its rule assertion.

export interface SecurityTestCase {
  id: string;
  description: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
}

export const dirtyDozenTests: SecurityTestCase[] = [
  { id: 'DD-01', description: 'Unauthenticated read on /users/user_1', collection: 'users', operation: 'get', expected: 'PERMISSION_DENIED' },
  { id: 'DD-02', description: 'Cross-user read on /users/user_1/private/contact', collection: 'users/private', operation: 'get', expected: 'PERMISSION_DENIED' },
  { id: 'DD-03', description: 'Unscoped list query on /certificates', collection: 'certificates', operation: 'list', expected: 'PERMISSION_DENIED' },
  { id: 'DD-04', description: 'Write with email_verified == false', collection: 'users', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 'DD-05', description: 'Shadow field injection (isAdmin: true) on /users', collection: 'users', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 'DD-06', description: 'Mutating immutable userId on /skills', collection: 'skills', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 'DD-07', description: 'Invalid verificationStatus enum on /certificates', collection: 'certificates', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 'DD-08', description: 'Oversized document ID poisoning (>128 chars)', collection: 'studentProfiles', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 'DD-09', description: 'Updating terminal Withdrawn internship application', collection: 'internshipApplications', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 'DD-10', description: 'Client-forged createdAt timestamp on /experience', collection: 'experience', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 'DD-11', description: 'Immutable createdAt tampering on /certificates update', collection: 'certificates', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 'DD-12', description: 'Access to unmapped collection /adminSecrets/1', collection: 'adminSecrets', operation: 'get', expected: 'PERMISSION_DENIED' },
];
