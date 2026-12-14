/**
 * Custom Clerk migrate source for Daily Life Planner user exports.
 * @see https://clerk.com/docs/guides/development/migrating/overview
 */
export default {
  key: "daily-life-planner",
  mapUser(raw) {
    const email = raw.emailAddress?.[0];
    if (!email) return null;
    return {
      externalId: raw.externalId ?? raw.sourceId,
      emailAddress: [email],
      firstName: raw.firstName,
      lastName: raw.lastName,
      passwordDigest: raw.passwordDigest,
      passwordHasher: raw.passwordHasher,
      publicMetadata: raw.publicMetadata ?? {},
      ...(raw.verified ? { skipPasswordChecks: false } : {}),
    };
  },
};