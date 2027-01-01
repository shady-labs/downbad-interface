import { enrollmentID } from '../../shared/connection.ts';
import { publicOrigin, passkeyOrigin } from '../../shared/brand.ts';
import {
  PasskeyHelp,
  friendlyPasskeyError,
  requirePasskeys,
} from './Passkeys.tsx';
import { useEffect, useRef, useState } from 'react';
import {
  canRetryInWindow,
  getWindowAssertion,
  nativeEnrollment,
} from './passkeyWindow.ts';
import { ActionForm, field } from '../../components/forms.tsx';
import { sendLink } from './emailLink.ts';
import { startGitHub } from './githubSignIn.ts';
import { Brand } from '../../components/Brand.tsx';
import { ThemeButton } from '../../components/ThemeToggle.tsx';
import type { PasskeyLoginResult } from '../../shared/contracts.ts';
import PasskeyUpgrade from './PasskeyUpgrade.tsx';
import { errorMessage, type Request } from '../../shared/http.ts';
import { ErrorRain } from './ErrorRain.tsx';
import { Button } from '../../ui/shadcn/button.tsx';
import { Input } from '../../ui/shadcn/input.tsx';
import { Label } from '../../ui/shadcn/label.tsx';
import { Alert } from '../../ui/shadcn/alert.tsx';
import { ToggleGroup, ToggleGroupItem } from '../../ui/shadcn/toggle-group.tsx';
import {
  Collapsible,
  CollapsibleContent,
  DisclosureTrigger,
} from '../../ui/shadcn/collapsible.tsx';

const purple = 'text-(--console-purple)';
// The sign-in and create-account choice reads as underlined tabs.
const accessTab =
  'min-h-11 min-w-0 rounded-none border-0 border-b-2 border-transparent bg-transparent px-0 py-[.65rem] -mb-px text-[.8rem] text-muted whitespace-normal [overflow-wrap:anywhere] hover:bg-transparent hover:text-text data-[state=on]:border-(--console-purple) data-[state=on]:bg-transparent data-[state=on]:text-text';
// A quiet disclosure trigger for passkey help.
export default function Login({
  request,
  announceSession,
  complete,
  initialLogin,
  admin,
  connect,
  error,
  github = false,
  passkeyOnly = false,
}: {
  request: Request;
  announceSession(): void;
  complete(): void;
  initialLogin: boolean;
  admin: boolean;
  connect?: boolean;
  error?: string;
  /** The API has GitHub sign-in configured. */
  github?: boolean;
  /** Complete sign-in on this page so the calling flow can keep state in memory. */
  passkeyOnly?: boolean;
}) {
  const [login, setLogin] = useState(initialLogin || admin);
  const [choosing, choose] = useState(Boolean(connect && !admin));
  const help = useRef<HTMLButtonElement>(null);
  // Which form's help is open, so switching forms starts with it closed.
  const [helpFor, setHelpFor] = useState<'login' | 'signup' | null>(null);
  const mode = login ? 'login' : 'signup';
  const passkeyFields = useRef<HTMLDivElement>(null);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), [login]);
  const [draft, setDraft] = useState({ name: '', handle: '' });
  const [upgrade, setUpgrade] =
    useState<PublicKeyCredentialCreationOptionsJSON>();
  const [working, setWorking] = useState(false);
  const [alternate, setAlternate] = useState(false);
  const [failure, setFailure] = useState('');
  const [passkeySignup, setPasskeySignup] = useState(false);
  const [revealHelp, setRevealHelp] = useState(false);
  const originalPage =
    location.origin === passkeyOrigin && !connect && !location.hash && !admin;
  // A link opens a plain dashboard, so setup and admin flows stay on passkeys.
  const emailLinks = !admin && !connect && !originalPage && !passkeyOnly;
  const title = admin
    ? 'Confirm admin access'
    : login
      ? 'Sign in'
      : 'Create account';

  function finish() {
    if (admin) location.replace('/admin');
    else complete();
  }

  async function authenticate(
    method: 'login' | 'window' | 'original' | 'register',
    form?: FormData,
  ) {
    const key = requirePasskeys();
    const route = login ? '/app/auth/login' : '/app/auth/register';
    const payload = form ? Object.fromEntries(form) : {};
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    let response;
    if (method === 'window') {
      response = await getWindowAssertion(request, signal);
    } else {
      try {
        const credential = login
          ? await navigator.credentials.get({
              publicKey: key.parseRequestOptionsFromJSON(
                await request<PublicKeyCredentialRequestOptionsJSON>(
                  route +
                    (method === 'original' ? '/original-options' : '/options'),
                  'POST',
                  payload,
                  signal,
                ),
              ),
              signal,
            })
          : await navigator.credentials.create({
              publicKey: key.parseCreationOptionsFromJSON(
                await request<PublicKeyCredentialCreationOptionsJSON>(
                  route + '/options',
                  'POST',
                  payload,
                  signal,
                ),
              ),
              signal,
            });
        if (!(credential instanceof PublicKeyCredential))
          throw new Error('Select a passkey and try again.');
        response = credential.toJSON();
      } catch (err) {
        if (method === 'login' && canRetryInWindow(err, location.origin)) {
          setFailure('No passkey selected.');
          setHelpFor('login');
          setRevealHelp(true);
          return;
        }
        throw err;
      }
    }
    signal.throwIfAborted();
    const result = await request<PasskeyLoginResult>(
      route + '/verify',
      'POST',
      response,
      signal,
    );
    signal.throwIfAborted();
    setDraft({ name: '', handle: '' });
    announceSession();
    if (
      login &&
      result?.ok &&
      result.upgrade &&
      nativeEnrollment(result.upgrade, location.origin)
    ) {
      setUpgrade(result.upgrade);
    } else finish();
  }

  async function signIn(method: 'login' | 'window' | 'original') {
    if (working) return;
    setFailure('');
    setRevealHelp(false);
    setWorking(true);
    try {
      await authenticate(method);
    } catch (err) {
      if (method === 'window') setAlternate(true);
      setFailure(errorMessage(friendlyPasskeyError(err)));
    } finally {
      setWorking(false);
    }
  }

  // The help only renders after a failure, so focus it once it exists.
  useEffect(() => {
    if (revealHelp) help.current?.focus();
  }, [revealHelp]);

  // The reveal button disappears, so keep keyboard focus on the new fields.
  useEffect(() => {
    if (passkeySignup) passkeyFields.current?.querySelector('input')?.focus();
  }, [passkeySignup]);

  const passkeyForm = (
    <ActionForm
      label="Create account with a passkey"
      secondary={emailLinks}
      submit={async (data) => {
        try {
          await authenticate('register', data);
        } catch (err) {
          throw friendlyPasskeyError(err);
        }
      }}
    >
      <Label className="grid items-stretch">
        Workspace name
        <Input
          name="name"
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          maxLength={60}
          placeholder="My team"
          required
        />
      </Label>
      <Label className="grid items-stretch">
        Username
        <Input
          name="handle"
          value={draft.handle}
          onChange={(e) => setDraft({ ...draft, handle: e.target.value })}
          maxLength={32}
          minLength={3}
          spellCheck={false}
          autoComplete="username webauthn"
          placeholder="your-name"
          required
        />
      </Label>
    </ActionForm>
  );

  return (
    <main className="auth-layout relative grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] h-full min-h-0 overflow-hidden bg-background below-60rem:grid-cols-[1fr]">
      {/* The wordmark returns to the homepage. It sits above both columns so it keeps the
        top-left corner on phones, where the decorative column is hidden. */}
      <header className="absolute top-[1.25rem] start-[clamp(2rem,6vw,6rem)] z-4 flex items-center h-[2.6rem] below-60rem:top-[.75rem] below-60rem:start-4">
        <Brand />
      </header>
      <section
        className={`relative flex flex-col justify-center min-w-0 min-h-0 overflow-hidden p-[clamp(2rem,6vw,6rem)] bg-background
      [border-inline-end:1px_solid_color-mix(in_srgb,var(--console-purple)_28%,var(--line))] below-60rem:hidden
      after:content-[''] after:absolute after:inset-0 after:pointer-events-none after:z-3 after:[background:repeating-linear-gradient(transparent_0_3px,#0000000b_3px_4px)]`}
      >
        <div className="auth-copy relative z-1 m-0 w-fit max-w-full">
          <h1 className="text-[length:clamp(2.8rem,5.3vw,5.5rem)] font-[750] tracking-[-.065em] leading-[1.12] max-w-[12ch] [text-shadow:3px_3px_0_var(--background)]">
            {connect ? (
              <>
                Server
                <br />
                <span className={purple}>monitoring.</span>
              </>
            ) : (
              <>
                <span className="text-action light:text-(--text) light:bg-(--action-fill) light:px-[.1em] light:-mx-[.1em]">
                  Know
                </span>{' '}
                when
                <br />
                things go
                <br />
                <span className={purple}>down.</span>
              </>
            )}
          </h1>
          <p className="max-w-[34ch] mt-[1.8rem] text-muted text-[.85rem] leading-[1.8]">
            {connect
              ? 'Choose your workspace. Review the server. Verify its first report.'
              : 'Your endpoints, servers and status pages. One place to keep an eye on them.'}
          </p>
        </div>
        <ErrorRain />
      </section>
      <section className="auth-content" aria-label="Account access">
        <div className="auth-tools flex justify-end flex-none p-[1.25rem_1.5rem_.5rem] below-60rem:p-[.75rem_1rem_0]">
          <ThemeButton iconOnly />
        </div>
        <div
          className="auth-scroll flex flex-col flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain focus-visible:[outline:2px_solid_var(--focus)] focus-visible:[outline-offset:-3px]"
          tabIndex={0}
          aria-label="Sign-in panel"
        >
          <div className="auth-card below-60rem:mt-0">
            {upgrade ? (
              <PasskeyUpgrade
                options={upgrade}
                request={request}
                finish={finish}
              />
            ) : choosing ? (
              <div className="grid gap-[.6rem]">
                <h2>
                  {enrollmentID(location.hash)
                    ? 'Sign in to approve this installation'
                    : 'Start from your installer'}
                </h2>
                <p className="text-[.8rem] text-muted">
                  {enrollmentID(location.hash)
                    ? 'New here? Create a workspace first.'
                    : 'Open the complete setup link on the machine you want to connect.'}
                </p>
                <Button
                  variant="primary"
                  onClick={() => {
                    setLogin(false);
                    choose(false);
                  }}
                >
                  Create a free account
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setLogin(true);
                    choose(false);
                  }}
                >
                  Already have an account? Sign in
                </Button>
                <small className="text-[.8rem] text-muted">
                  Keep the installer open until the first report.
                </small>
              </div>
            ) : (
              <>
                {connect && !admin && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={working}
                    onClick={() => {
                      setFailure('');
                      setLogin(!login);
                    }}
                  >
                    {login
                      ? 'Need a workspace? Create account'
                      : 'Already registered? Sign in'}
                  </Button>
                )}
                {!admin && !connect && (
                  <ToggleGroup
                    type="single"
                    aria-label="Account access"
                    className="auth-access w-full flex-nowrap items-stretch gap-7 border-b border-line"
                    value={mode}
                    disabled={working}
                    onValueChange={(value) => {
                      if (value === 'login') setLogin(true);
                      else if (value !== 'signup') return;
                      else if (originalPage)
                        location.assign(publicOrigin + '/app?signup');
                      else {
                        setLogin(false);
                        setFailure('');
                      }
                    }}
                  >
                    <ToggleGroupItem value="login" className={accessTab}>
                      Sign in
                    </ToggleGroupItem>
                    <ToggleGroupItem value="signup" className={accessTab}>
                      Create account
                    </ToggleGroupItem>
                  </ToggleGroup>
                )}
                {/* The tabs already name the form, so the heading is for screen readers only. */}
                <h2 className={!admin && !connect ? 'sr-only' : undefined}>
                  {title}
                </h2>
                {(!login || connect) && (
                  <p className="m-[.75rem_0_1.65rem] text-[.8rem] leading-[1.7] text-muted">
                    {connect
                      ? 'Keep the installer open. You’ll review the server next.'
                      : emailLinks
                        ? github
                          ? 'Create a workspace with your email or GitHub, or with a passkey.'
                          : 'Create a workspace with a link sent to your email, or with a passkey.'
                        : 'Create a workspace and save your passkey.'}
                  </p>
                )}
                {error && (
                  <Alert
                    variant="destructive"
                    className="my-[.8rem] text-[.78rem]"
                    role="alert"
                  >
                    {error}
                  </Alert>
                )}
                {originalPage && !login ? (
                  <Button asChild variant="primary">
                    <a href={publicOrigin + '/app?signup'}>
                      Create account on pninefive.xyz
                    </a>
                  </Button>
                ) : emailLinks ? (
                  <>
                    <OtherMethods request={request} github={github} />
                    <div className="grid gap-2 mt-6 pt-5 [border-top:1px_dashed_var(--line)]">
                      {login ? (
                        <>
                          {failure && (
                            <Alert variant="destructive" role="alert">
                              {failure}
                            </Alert>
                          )}
                          <Button
                            type="button"
                            variant="secondary"
                            disabled={working}
                            onClick={() => void signIn('login')}
                          >
                            {working ? 'Working…' : 'Sign in with a passkey'}
                          </Button>
                        </>
                      ) : passkeySignup ? (
                        <div ref={passkeyFields}>{passkeyForm}</div>
                      ) : (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => setPasskeySignup(true)}
                        >
                          Create with a passkey
                        </Button>
                      )}
                    </div>
                  </>
                ) : login ? (
                  <>
                    {failure && (
                      <Alert
                        variant="destructive"
                        className="mb-4"
                        role="alert"
                      >
                        {failure}
                      </Alert>
                    )}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void signIn('login');
                      }}
                    >
                      <Button variant="primary" disabled={working}>
                        {working ? 'Working…' : 'Sign in with a passkey'}
                      </Button>
                      {originalPage && (
                        <Button asChild variant="secondary">
                          <a href={publicOrigin + '/app?login'}>
                            Sign in on pninefive.xyz
                          </a>
                        </Button>
                      )}
                    </form>
                  </>
                ) : (
                  passkeyForm
                )}
                {/* With email available, passkey help waits until a passkey
                    attempt fails or the passkey signup form is open. */}
                {(!emailLinks || (login ? failure !== '' : passkeySignup)) && (
                  <Collapsible
                    open={helpFor === mode}
                    onOpenChange={(open) => setHelpFor(open ? mode : null)}
                    className="mt-5 text-[.78rem] text-muted"
                  >
                    <DisclosureTrigger ref={help}>
                      {login ? 'Can’t use your passkey?' : 'About your passkey'}
                    </DisclosureTrigger>
                    <CollapsibleContent>
                      {login && location.origin === publicOrigin ? (
                        <div className="grid gap-2 mt-3">
                          <Button
                            variant="secondary"
                            size="sm"
                            type="button"
                            disabled={working}
                            onClick={() => signIn('window')}
                          >
                            Use a passkey from the old site
                          </Button>
                          <small>
                            Opens {new URL(passkeyOrigin).hostname} in a
                            separate window.
                          </small>
                          <Collapsible>
                            <DisclosureTrigger>
                              Lost your passkey?
                            </DisclosureTrigger>
                            <CollapsibleContent>
                              <PasskeyHelp />
                            </CollapsibleContent>
                          </Collapsible>
                          {alternate && (
                            <>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={working}
                                onClick={() => signIn('original')}
                              >
                                Try my old passkey on this page
                              </Button>
                              {failure && !passkeyOnly && (
                                <a
                                  className="justify-self-center py-1"
                                  href={
                                    passkeyOrigin +
                                    (connect ? '/connect' : '/app') +
                                    location.search +
                                    location.hash
                                  }
                                >
                                  Open original sign-in page
                                </a>
                              )}
                            </>
                          )}
                        </div>
                      ) : (
                        <PasskeyHelp />
                      )}
                    </CollapsibleContent>
                  </Collapsible>
                )}
                {!connect && !admin && !passkeyOnly && (
                  <a
                    className="auth-demo block w-fit mt-[1.8rem] mx-auto mb-0 px-3 py-[.45rem] text-[.72rem] bg-(--console-purple-panel) text-(--console-purple) border border-solid border-[color-mix(in_srgb,var(--console-purple)_35%,transparent)] no-underline hover:underline"
                    href="/demo"
                  >
                    Just looking? Try the demo
                  </a>
                )}
              </>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}

// GitHub signs in a connected account or starts a new one. The email form gets
// the same answer for every address, so it never says whether an account
// exists: a known address gets a sign-in link, a new one a signup link.
function OtherMethods({
  request,
  github,
}: {
  request: Request;
  github: boolean;
}) {
  const [sent, setSent] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [failure, setFailure] = useState('');
  const status = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (sent) status.current?.focus();
  }, [sent]);
  return (
    <div className="grid gap-2">
      {sent ? (
        <>
          <p
            ref={status}
            tabIndex={-1}
            role="status"
            className="text-[.8rem] leading-[1.7]"
          >
            Check <bdi>{sent}</bdi>. The link works once for 15 minutes. It can
            take a minute to arrive.
          </p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setSent(null)}
          >
            Use a different email
          </Button>
        </>
      ) : (
        <ActionForm
          label="Email me a link"
          submit={async (form) => {
            const email = field(form, 'email').trim();
            await sendLink(request, email, false);
            setSent(email);
          }}
        >
          <Label className="grid items-stretch">
            Email
            <Input
              name="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              spellCheck={false}
              placeholder="you@example.com"
              required
            />
          </Label>
        </ActionForm>
      )}
      {github && (
        <>
          <Button
            type="button"
            variant="secondary"
            disabled={leaving}
            onClick={() => {
              setLeaving(true);
              setFailure('');
              startGitHub(request, false).catch((error: unknown) => {
                setLeaving(false);
                setFailure(errorMessage(error));
              });
            }}
          >
            {leaving ? 'Opening GitHub…' : 'Continue with GitHub'}
          </Button>
          {failure && (
            <Alert variant="destructive" role="alert">
              {failure}
            </Alert>
          )}
        </>
      )}
    </div>
  );
}
