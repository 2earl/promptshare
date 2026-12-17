/**
 * Who may open /admin (docs/DESIGN.md §8b): 2earl's owner and admins, as login says
 * (`StaffDirectory`, 2earl/login GATEWAY_INTEGRATION §5.1a). Read live, so taking the role away in
 * login's /admin/team takes effect at once. Support staff are not admins.
 */
export type AdminRole = 'owner' | 'admin';

interface StaffDirectory {
  roleOf(userId: string): Promise<'owner' | 'admin' | 'support' | null>;
}

export async function adminRole(env: Env, uid: string): Promise<AdminRole | null> {
  try {
    const role = await (env.STAFF as unknown as StaffDirectory).roleOf(uid);
    if (role === 'owner' || role === 'admin') return role;
  } catch {
    // login can't be asked: nobody is an admin by guess, only the owner below.
  }
  // The owner keeps access to moderation even while login's directory doesn't answer.
  return uid === env.OWNER_UID ? 'owner' : null;
}
