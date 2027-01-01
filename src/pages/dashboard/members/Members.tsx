import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  OrganizationInvitation,
  OrganizationMember,
  OrganizationRole,
  OrganizationView,
  Workspace,
} from '../../../shared/contracts.ts';
import { HttpError, type Request } from '../../../shared/http.ts';
import { useResource } from '../../../shared/useResource.ts';
import { dayLabel, exactTime } from '../../../shared/time.ts';
import { ActionForm, CopyValue, field } from '../../../components/forms.tsx';
import { Loading } from '../../../ui/feedback.tsx';
import { Heading } from '../../../components/layout.tsx';
import {
  describeEvent,
  memberActions,
  roleNames,
  roleScope,
  workspaceActions,
} from './model.ts';
import { Button } from '../../../ui/shadcn/button.tsx';
import { Input } from '../../../ui/shadcn/input.tsx';
import { Alert, AlertDescription } from '../../../ui/shadcn/alert.tsx';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../../ui/shadcn/card.tsx';
import { Checkbox } from '../../../ui/shadcn/checkbox.tsx';
import { Label } from '../../../ui/shadcn/label.tsx';
import { RadioGroup, RadioGroupItem } from '../../../ui/shadcn/radio-group.tsx';
import {
  Collapsible,
  CollapsibleContent,
  DisclosureTrigger,
} from '../../../ui/shadcn/collapsible.tsx';

type Editing =
  | { kind: 'remove'; member: OrganizationMember }
  | { kind: 'role'; member: OrganizationMember }
  | { kind: 'projects'; member: OrganizationMember }
  | { kind: 'invite' }
  | { kind: 'rename-project'; project: Workspace }
  | { kind: 'rename-workspace' }
  | null;

/**
 * The current workspace (the API's organization): its projects and people.
 * Every change names the exact person and the role this screen showed, so a
 * stale screen gets a conflict instead of acting on someone whose standing
 * changed.
 */
export default function Members({
  api,
  self,
  demo,
  current,
  leave,
  newProject,
  renamed,
}: {
  api: Request;
  self: string | null;
  demo: boolean;
  /** The project this tab has open. */
  current: string;
  /** Called after the signed-in person leaves; their access here is gone. */
  leave(): void;
  /** Opens the dashboard's New project dialog. */
  newProject(): void;
  /** Called after a rename the sidebar shows, so the session is read again. */
  renamed(): void;
}) {
  const load = useCallback(
    (signal: AbortSignal) =>
      api<OrganizationView>('/organization', 'GET', undefined, signal),
    [api],
  );
  const { data, error, refresh } = useResource(load, 0);
  const [editing, edit] = useState<Editing>(null);
  const [link, setLink] = useState<{ email: string; url: string } | null>(null);
  const [notice, setNotice] = useState('');
  const opener = useRef<HTMLElement | null>(null);
  const page = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (editing) panel.current?.focus();
  }, [editing]);

  function open(next: Editing, button: HTMLElement) {
    opener.current = button;
    setNotice('');
    edit(next);
  }
  function close(message = '') {
    edit(null);
    setNotice(message);
    // Return focus to the control that opened the panel when it still exists.
    requestAnimationFrame(() =>
      (opener.current?.isConnected ? opener.current : page.current)?.focus(),
    );
  }
  async function write(
    path: string,
    method: 'POST' | 'PATCH' | 'DELETE',
    body?: object,
  ) {
    try {
      return await api<{ link?: string } | null>(path, method, body);
    } catch (failure) {
      if (failure instanceof HttpError && failure.status === 409) refresh();
      throw failure;
    }
  }

  if (!data)
    return (
      <>
        <Heading
          title="Organization"
          description="Who can open each project in this workspace"
        />
        {error ? (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : (
          <Loading inline label="Loading people and projects…" />
        )}
      </>
    );
  const view = data;
  const manager = view.role === 'owner' || view.role === 'admin';
  const can = workspaceActions(view.role);
  const projectName = (slug: string) =>
    view.projects.find((p) => p.slug === slug)?.name ?? slug;

  return (
    <div ref={page} tabIndex={-1} className="outline-none">
      <Heading
        title="Organization"
        description={
          view.name +
          ' · You are ' +
          roleNames[view.role].toLowerCase() +
          ': ' +
          roleScope[view.role].toLowerCase()
        }
      >
        {can.renameWorkspace && !demo && (
          <Button
            type="button"
            variant="secondary"
            onClick={(event) =>
              open({ kind: 'rename-workspace' }, event.currentTarget)
            }
          >
            Rename workspace
          </Button>
        )}
        {manager && (
          <Button
            type="button"
            variant="primary"
            onClick={(event) => open({ kind: 'invite' }, event.currentTarget)}
          >
            Invite
          </Button>
        )}
      </Heading>
      <div role="status" className="empty:hidden">
        {notice && (
          <Alert>
            <AlertDescription>{notice}</AlertDescription>
          </Alert>
        )}
      </div>
      {link && (
        <Card aria-label="Invitation link" role="region">
          <CardContent className="grid gap-2">
            <p className="m-0">
              Send this link to {link.email} yourself. It is shown once, works
              once and expires in 7 days.
            </p>
            <CopyValue label="Invitation link" value={link.url} />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="justify-self-start"
              onClick={() => setLink(null)}
            >
              Done
            </Button>
          </CardContent>
        </Card>
      )}

      {editing && (
        <Card
          ref={panel}
          tabIndex={-1}
          className="focus-visible:[outline:2px_solid_var(--focus)]"
        >
          <CardContent className="grid gap-2">
            {editing.kind === 'remove' && (
              <RemoveMember
                member={editing.member}
                self={self}
                projects={view.projects}
                cancel={() => close()}
                submit={async () => {
                  await write(
                    '/organization/members/' + editing.member.handle,
                    'DELETE',
                    { role: editing.member.role },
                  );
                  if (editing.member.handle === self) return leave();
                  refresh();
                  close(editing.member.name + ' was removed.');
                }}
              />
            )}
            {editing.kind === 'role' && (
              <ChangeRole
                member={editing.member}
                cancel={() => close()}
                submit={async (to) => {
                  await write(
                    '/organization/members/' + editing.member.handle,
                    'PATCH',
                    { role: editing.member.role, to },
                  );
                  refresh();
                  close(editing.member.name + ' is now ' + roleNames[to] + '.');
                }}
              />
            )}
            {editing.kind === 'projects' && (
              <ChooseProjects
                member={editing.member}
                projects={view.projects}
                cancel={() => close()}
                submit={async (projects) => {
                  await write(
                    '/organization/members/' +
                      editing.member.handle +
                      '/projects',
                    'PATCH',
                    { role: editing.member.role, projects },
                  );
                  refresh();
                  close(editing.member.name + "'s projects were saved.");
                }}
              />
            )}
            {editing.kind === 'rename-project' && (
              <Rename
                label="Project name"
                value={editing.project.name}
                cancel={() => close()}
                submit={async (name) => {
                  await write(
                    '/organization/projects/' + editing.project.slug,
                    'PATCH',
                    { name },
                  );
                  if (editing.project.slug === current) return renamed();
                  refresh();
                  close('The project is now ' + name + '.');
                }}
              />
            )}
            {editing.kind === 'rename-workspace' && (
              <Rename
                label="Workspace name"
                value={view.name}
                cancel={() => close()}
                submit={async (name) => {
                  await write('/organization', 'PATCH', { name });
                  renamed();
                }}
              />
            )}
            {editing.kind === 'invite' && (
              <Invite
                projects={view.projects}
                demo={demo}
                cancel={() => close()}
                submit={async (body) => {
                  const result = await write(
                    '/organization/invitations',
                    'POST',
                    body,
                  );
                  refresh();
                  if (result?.link)
                    setLink({ email: body.email, url: result.link });
                  close('Invitation created for ' + body.email + '.');
                }}
              />
            )}
          </CardContent>
        </Card>
      )}

      <Card role="region" aria-labelledby="projects-heading">
        <CardHeader>
          <CardTitle id="projects-heading" className="m-0">
            Projects
          </CardTitle>
          <CardDescription className="col-span-full m-0">
            Each project has its own monitors, servers and alerts. Owners and
            admins open every project; members open the ones chosen for them.
          </CardDescription>
          {can.manageProjects && !demo && (
            <CardAction>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={newProject}
              >
                New project
              </Button>
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          <ul className="list-none m-0 p-0 grid">
            {view.projects.map((project) => (
              <li
                key={project.slug}
                className="flex flex-wrap items-center justify-between gap-2 py-2 border-0 border-b border-solid border-line last:border-b-0"
              >
                <span>
                  <strong>{project.name}</strong>
                  {project.slug === current && (
                    <small className="text-muted"> · Open now</small>
                  )}
                </span>
                {can.manageProjects && !demo && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={'Rename ' + project.name}
                    onClick={(e) =>
                      open({ kind: 'rename-project', project }, e.currentTarget)
                    }
                  >
                    Rename
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card role="region" aria-labelledby="people-heading">
        <CardHeader>
          <CardTitle id="people-heading" className="m-0">
            People
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-none m-0 p-0 grid gap-2">
            {view.members.map((member) => {
              const can = memberActions(view, member, self);
              return (
                <li
                  key={member.handle}
                  className="grid gap-1 py-2 border-0 border-b border-solid border-line last:border-b-0"
                >
                  <span>
                    <strong>{member.name}</strong>{' '}
                    <small className="text-muted">@{member.handle}</small>
                    {member.handle === self && <small> · You</small>}
                  </span>
                  <small className="text-muted">
                    {roleNames[member.role]} · Joined {dayLabel(member.joined)}
                    {member.projects &&
                      ' · ' + member.projects.map(projectName).join(', ')}
                  </small>
                  <span className="flex flex-wrap gap-2 empty:hidden">
                    {can.chooseProjects && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={(e) =>
                          open({ kind: 'projects', member }, e.currentTarget)
                        }
                      >
                        Projects
                      </Button>
                    )}
                    {can.changeRole && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={(e) =>
                          open({ kind: 'role', member }, e.currentTarget)
                        }
                      >
                        Change role
                      </Button>
                    )}
                    {(can.remove || can.leave) && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={(e) =>
                          open({ kind: 'remove', member }, e.currentTarget)
                        }
                      >
                        {can.leave ? 'Leave workspace' : 'Remove'}
                      </Button>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      {manager && view.invitations && (
        <Invitations
          invitations={view.invitations}
          projectName={projectName}
          resend={async (invitation) => {
            const result = await write(
              '/organization/invitations/' + invitation.id + '/resend',
              'POST',
              {},
            );
            refresh();
            if (result?.link)
              setLink({ email: invitation.email, url: result.link });
            setNotice('A new link replaced the earlier one.');
          }}
          revoke={async (invitation) => {
            await write('/organization/invitations/' + invitation.id, 'DELETE');
            refresh();
            setNotice(
              'The invitation to ' + invitation.email + ' was revoked.',
            );
          }}
        />
      )}

      {manager && view.audit && view.audit.length > 0 && (
        <Card>
          <Collapsible asChild>
            <CardContent>
              <DisclosureTrigger className="w-full justify-start">
                History
              </DisclosureTrigger>
              <CollapsibleContent className="grid gap-2 pt-2">
                <ul className="list-none m-0 p-0 grid gap-1">
                  {view.audit.map((event) => (
                    <li key={event.id}>
                      {describeEvent(event)}{' '}
                      <small className="text-muted">
                        · {exactTime(event.created)}
                      </small>
                    </li>
                  ))}
                </ul>
                <p className="hint">The last 100 changes in 90 days.</p>
              </CollapsibleContent>
            </CardContent>
          </Collapsible>
        </Card>
      )}
    </div>
  );
}

function RemoveMember({
  member,
  self,
  projects,
  cancel,
  submit,
}: {
  member: OrganizationMember;
  self: string | null;
  projects: Workspace[];
  cancel(): void;
  submit(): Promise<void>;
}) {
  const leaving = member.handle === self;
  return (
    <ActionForm
      label={leaving ? 'Leave workspace' : 'Remove ' + member.name}
      danger
      close={cancel}
      submit={submit}
    >
      <p className="m-0">
        {leaving
          ? 'You lose access to this workspace’s projects. Your sessions and keys for them stop working.'
          : 'Their sessions and keys for these projects stop working. Monitors and history stay.'}
      </p>
      {!leaving && (
        <small className="text-muted">
          {member.projects
            ? member.projects
                .map(
                  (slug) => projects.find((p) => p.slug === slug)?.name ?? slug,
                )
                .join(', ')
            : 'Every project in this workspace'}
        </small>
      )}
    </ActionForm>
  );
}

function ChangeRole({
  member,
  cancel,
  submit,
}: {
  member: OrganizationMember;
  cancel(): void;
  submit(to: OrganizationRole): Promise<void>;
}) {
  const choices = (['owner', 'admin', 'member'] as const).filter(
    (role) => role !== member.role,
  );
  return (
    <ActionForm
      label="Change role"
      close={cancel}
      submit={async (data) => {
        const to = choices.find((role) => role === field(data, 'role'));
        if (!to) throw new Error('Choose a new role.');
        await submit(to);
      }}
    >
      <fieldset className="grid gap-1 border-0 p-0 m-0">
        <legend>
          {member.name} is {roleNames[member.role].toLowerCase()}
        </legend>
        <RadioGroup name="role" defaultValue={choices[0]} className="gap-2">
          {choices.map((role) => (
            <Label key={role} className="items-start font-normal">
              <RadioGroupItem value={role} className="mt-0.5" />
              <span>
                {roleNames[role]}
                <small className="block text-muted">{roleScope[role]}</small>
              </span>
            </Label>
          ))}
        </RadioGroup>
      </fieldset>
      <p className="hint m-0">
        Owners and admins open every project. A member keeps the projects they
        already had.
      </p>
    </ActionForm>
  );
}

function Rename({
  label,
  value,
  cancel,
  submit,
}: {
  label: string;
  value: string;
  cancel(): void;
  submit(name: string): Promise<void>;
}) {
  return (
    <ActionForm
      label="Save name"
      close={cancel}
      submit={async (data) => {
        const name = field(data, 'name').trim();
        if (!name) throw new Error('Enter a name.');
        await submit(name);
      }}
    >
      <label>
        {label}
        <Input name="name" defaultValue={value} maxLength={60} required />
      </label>
    </ActionForm>
  );
}

function ProjectChoices({
  projects,
  chosen,
}: {
  projects: Workspace[];
  chosen: string[];
}) {
  return (
    <fieldset className="grid gap-1 border-0 p-0 m-0">
      <legend>Projects</legend>
      {projects.map((project) => (
        <Label key={project.slug} className="font-normal">
          <Checkbox
            name="projects"
            value={project.slug}
            defaultChecked={chosen.includes(project.slug)}
          />
          {project.name}
        </Label>
      ))}
    </fieldset>
  );
}

function chosenProjects(data: FormData) {
  const projects = data.getAll('projects').map(String);
  if (projects.length === 0) throw new Error('Choose at least one project.');
  return projects;
}

function ChooseProjects({
  member,
  projects,
  cancel,
  submit,
}: {
  member: OrganizationMember;
  projects: Workspace[];
  cancel(): void;
  submit(projects: string[]): Promise<void>;
}) {
  return (
    <ActionForm
      label="Save projects"
      close={cancel}
      submit={(data) => submit(chosenProjects(data))}
    >
      <p className="m-0">
        Choose what {member.name} can open. Removing a project ends their
        sessions and keys there; its monitors and history stay.
      </p>
      <ProjectChoices projects={projects} chosen={member.projects ?? []} />
    </ActionForm>
  );
}

function Invite({
  projects,
  demo,
  cancel,
  submit,
}: {
  projects: Workspace[];
  demo: boolean;
  cancel(): void;
  submit(body: {
    email: string;
    role: 'admin' | 'member';
    projects: string[];
  }): Promise<void>;
}) {
  const [role, setRole] = useState<'admin' | 'member'>('member');
  return (
    <ActionForm
      label="Create invitation"
      close={cancel}
      disabled={demo}
      submit={(data) =>
        submit({
          email: field(data, 'email').trim(),
          role,
          projects: role === 'admin' ? [] : chosenProjects(data),
        })
      }
    >
      <label>
        Email address
        <Input name="email" type="email" autoComplete="off" required />
      </label>
      <fieldset className="grid gap-1 border-0 p-0 m-0">
        <legend>Access</legend>
        <RadioGroup
          name="role"
          value={role}
          onValueChange={(next) => {
            if (next === 'member' || next === 'admin') setRole(next);
          }}
          className="gap-2"
        >
          {(['member', 'admin'] as const).map((choice) => (
            <Label key={choice} className="items-start font-normal">
              <RadioGroupItem value={choice} className="mt-0.5" />
              <span>
                {roleNames[choice]}
                <small className="block text-muted">{roleScope[choice]}</small>
              </span>
            </Label>
          ))}
        </RadioGroup>
      </fieldset>
      {role === 'member' && (
        <ProjectChoices
          projects={projects}
          chosen={projects.slice(0, 1).map((p) => p.slug)}
        />
      )}
      <p className="hint m-0">
        Nothing is shared until they accept with a passkey. Alert emails stay
        separate from membership.
      </p>
    </ActionForm>
  );
}

const deliveryNames: Record<OrganizationInvitation['delivery'], string> = {
  queued: 'Email queued',
  accepted: 'Emailed',
  failed: 'Email failed',
  cancelled: 'Email cancelled',
  unavailable: 'Link only',
};

function Invitations({
  invitations,
  projectName,
  resend,
  revoke,
}: {
  invitations: OrganizationInvitation[];
  projectName(slug: string): string;
  resend(invitation: OrganizationInvitation): Promise<void>;
  revoke(invitation: OrganizationInvitation): Promise<void>;
}) {
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const open = invitations.filter(
    (i) => i.state === 'pending' || i.state === 'expired',
  );
  if (open.length === 0) return null;
  async function run(id: string, action: () => Promise<void>) {
    setBusy(id);
    setFailure('');
    try {
      await action();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(null);
    }
  }
  return (
    <Card role="region" aria-labelledby="invitations-heading">
      <CardHeader>
        <CardTitle id="invitations-heading" className="m-0">
          Invitations
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-2">
        {failure && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{failure}</AlertDescription>
          </Alert>
        )}
        <ul className="list-none m-0 p-0 grid gap-2">
          {open.map((invitation) => (
            <li key={invitation.id} className="grid gap-1">
              <span>
                <strong>{invitation.email}</strong> ·{' '}
                {roleNames[invitation.role]}
              </span>
              <small className="text-muted">
                {invitation.state === 'expired'
                  ? 'Expired'
                  : 'Expires ' + dayLabel(invitation.expires)}{' '}
                · {deliveryNames[invitation.delivery]}
                {invitation.role === 'member' &&
                  ' · ' + invitation.projects.map(projectName).join(', ')}
              </small>
              <span className="flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={busy === invitation.id}
                  onClick={() =>
                    void run(invitation.id, () => resend(invitation))
                  }
                >
                  Resend
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={busy === invitation.id}
                  onClick={() =>
                    void run(invitation.id, () => revoke(invitation))
                  }
                >
                  Revoke
                </Button>
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
