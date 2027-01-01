import type {
  Organization,
  OrganizationEvent,
  OrganizationMember,
  OrganizationRole,
  OrganizationView,
} from '../../../shared/contracts.ts';

/** What the signed-in person may do to one member. Absent actions are not shown. */
export function memberActions(
  view: OrganizationView,
  member: OrganizationMember,
  self: string | null,
) {
  const owners = view.members.filter((m) => m.role === 'owner').length;
  const lastOwner = member.role === 'owner' && owners === 1;
  const isSelf = self !== null && member.handle === self;
  const manager = view.role === 'owner' || view.role === 'admin';
  return {
    leave: isSelf && !lastOwner,
    remove:
      !isSelf &&
      !lastOwner &&
      (view.role === 'owner' ||
        (view.role === 'admin' && member.role === 'member')),
    changeRole: view.role === 'owner' && !lastOwner,
    chooseProjects: manager && member.role === 'member',
  };
}

export const roleNames: Record<OrganizationRole, string> = {
  owner: 'Owner',
  admin: 'Admin',
  member: 'Member',
};

// The dashboard calls an organization a workspace; each of its projects has
// its own monitors, servers and alerts.
export const roleScope: Record<OrganizationRole, string> = {
  owner: 'Full access, people and roles',
  admin: 'Full access and invitations',
  member: 'Chosen projects only',
};

/** Workspaces a person may own; joining others by invitation has no limit. */
export const ownedWorkspaceLimit = 5;

export function canCreateWorkspace(organizations: Organization[]): boolean {
  return (
    organizations.filter((org) => org.role === 'owner').length <
    ownedWorkspaceLimit
  );
}

/** Owners and admins add and rename projects; only owners rename the workspace. */
export function workspaceActions(role: OrganizationRole) {
  return {
    manageProjects: role === 'owner' || role === 'admin',
    renameWorkspace: role === 'owner',
  };
}

function who(person: { name?: string; handle?: string } | null) {
  if (!person) return 'A removed account';
  return person.name || person.handle || 'Someone';
}

/** One line of organization history, from fixed fields only. */
export function describeEvent(event: OrganizationEvent): string {
  const actor = who(event.actor);
  const target = event.target?.email ?? who(event.target);
  switch (event.action) {
    case 'invite':
      return `${actor} invited ${target} as ${event.detail || 'a member'}`;
    case 'resend':
      return `${actor} resent the invitation to ${target}`;
    case 'revoke':
      return `${actor} revoked the invitation to ${target}`;
    case 'accept':
      return `${actor} joined from the invitation to ${target}`;
    case 'remove':
      return `${actor} removed ${target}`;
    case 'leave':
      return `${actor} left the workspace`;
    case 'role':
      return `${actor} changed ${target}: ${event.detail}`;
    case 'projects':
      return `${actor} set ${target}'s projects: ${event.detail}`;
    case 'project':
      return `${actor} ${event.detail}`;
    case 'rename':
      return `${actor} renamed the workspace: ${event.detail}`;
  }
}

/** The fragment an invitation link carries. Read once and never stored. */
export function invitationToken(hash: string): string | null {
  const match = /^#invite=([A-Za-z0-9_-]{43})$/.exec(hash);
  return match?.[1] ?? null;
}
