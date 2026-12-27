import {publicOrigin,passkeyOrigin} from '../../shared/brand.ts';
import {PasskeyHelp, friendlyPasskeyError, requirePasskeys} from './Passkeys.tsx';
import { Input } from '../../shared/controls.tsx';
import { useEffect, useRef, useState } from 'react';
import {canRetryInWindow, getWindowAssertion, nativeEnrollment} from './passkeyWindow.ts';
import { ActionForm } from '../../shared/components.tsx';
import { ThemeButton } from '../../shared/preferences.tsx';
import type {PasskeyLoginResult} from '../../shared/contracts.ts';
import PasskeyUpgrade from './PasskeyUpgrade.tsx';
import {errorMessage, type Request } from '../../shared/http.ts';
import {ErrorRain} from './ErrorRain.tsx';

const purple = 'text-(--console-purple) [text-shadow:3px_3px_0_color-mix(in_srgb,var(--console-purple)_25%,var(--background))]';
const provider = `flex items-center justify-center gap-[.65rem] min-h-[2.75rem] border border-solid border-line rounded-[2px] bg-transparent
  text-[.76rem] text-muted disabled:opacity-80 disabled:cursor-default`;

export default function Auth({ request, announceSession, complete, initialLogin, admin, connect, error }: {
  request: Request; announceSession():void; complete(): void; initialLogin: boolean; admin: boolean; connect?: boolean; error?: string;
}) {
  const [login, setLogin] = useState(initialLogin || admin);
  const [choosing,choose]=useState(Boolean(connect && !admin));
  const [useWindow, setWindow] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), [login]);
  const [draft, setDraft] = useState({name:'', handle:''});
  const [upgrade,setUpgrade]=useState<PublicKeyCredentialCreationOptionsJSON>();
  const [working,setWorking]=useState(false);
  const [failure,setFailure]=useState('');
  const mode = !login ? 'register' : useWindow ? 'window' : 'login';
  const labels = {register:'Create account with a passkey',window:'Open passkey window',login:'Sign in with a passkey'};
  const originalPage = location.origin===passkeyOrigin && !connect && !location.hash && !admin;
  const title = admin ? 'Confirm admin access' : login ? 'Sign in' : 'Create account';

  function finish(){
    if (admin) location.replace('/admin');
    else complete();
  }

  async function authenticate(method: 'login'|'window'|'original'|'register',form?:FormData) {
    const key = requirePasskeys();
    const route = login ? '/app/auth/login' : '/app/auth/register';
    const payload = form ? Object.fromEntries(form) : {};
    const controller = new AbortController();
    active.current = controller;
    const {signal} = controller;
    let response;
    if (method==='window') {
      response = await getWindowAssertion(request,signal);
    } else {
      try {
        const credential = login
          ? await navigator.credentials.get({publicKey:key.parseRequestOptionsFromJSON(
              await request<PublicKeyCredentialRequestOptionsJSON>(route + (method==='original'?'/original-options':'/options'),'POST',payload,signal)),signal})
          : await navigator.credentials.create({publicKey:key.parseCreationOptionsFromJSON(
              await request<PublicKeyCredentialCreationOptionsJSON>(route + '/options','POST',payload,signal)),signal});
        if (!(credential instanceof PublicKeyCredential)) throw new Error('Select a passkey and try again.');
        response = credential.toJSON();
      } catch (err) {
        if (method==='login' && canRetryInWindow(err,location.origin)) {
          setWindow(true);
          return;
        }
        throw err;
      }
    }
    signal.throwIfAborted();
    const result=await request<PasskeyLoginResult>(route + '/verify', 'POST', response, signal);
    signal.throwIfAborted();
    setDraft({name:'', handle:''});
    announceSession();
    if (login && result?.ok && result.upgrade && nativeEnrollment(result.upgrade, location.origin)) {
      setUpgrade(result.upgrade);
    } else finish();
  }

  async function signIn(method:'login'|'window'|'original') {
    if(working)return;
    setFailure('');
    setWorking(true);
    try {await authenticate(method);}
    catch(err){setFailure(errorMessage(friendlyPasskeyError(err)));}
    finally {setWorking(false);}
  }

  return <main className="auth-layout grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] h-full min-h-0 overflow-hidden bg-background below-60rem:grid-cols-[1fr]">
    <section className={`relative flex flex-col justify-center min-w-0 min-h-0 overflow-hidden p-[clamp(2rem,6vw,6rem)] bg-background
      [border-inline-end:1px_solid_color-mix(in_srgb,var(--console-purple)_28%,var(--line))] below-60rem:hidden
      after:content-[''] after:absolute after:inset-0 after:pointer-events-none after:z-3 after:[background:repeating-linear-gradient(transparent_0_3px,#0000000b_3px_4px)]`}>
      <div className="auth-copy relative z-1 m-0 w-fit max-w-full"><h1 className="text-[length:clamp(2.8rem,5.3vw,5.5rem)] font-[750] tracking-[-.065em] leading-[1.12] max-w-[12ch] [text-shadow:3px_3px_0_var(--background)]">{connect ? <>Connect<br/><span className={purple}>your server.</span></> : <><span className="text-action [text-shadow:3px_3px_0_color-mix(in_srgb,var(--action-fill)_25%,var(--background))] light:text-[#896400]">Know</span> when<br/>things go<br/><span className={purple}>down.</span></>}</h1>
        <p className="max-w-[34ch] mt-[1.8rem] ps-4 [border-inline-start:2px_solid_var(--console-purple)] text-muted text-[.85rem] leading-[1.8]">{connect?'Choose your workspace. Review the server. Verify its first report.':'Your endpoints, servers and status pages. One place to keep an eye on them.'}</p>
      </div>
      <ErrorRain/>
    </section>
    <section className="auth-content" aria-label="Account access">
      <div className="auth-tools flex justify-end flex-none p-[1.25rem_1.5rem_.5rem] below-60rem:p-[.75rem_1rem_0]"><ThemeButton iconOnly /></div>
      <div className="auth-scroll flex flex-col flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain focus-visible:[outline:2px_solid_var(--focus)] focus-visible:[outline-offset:-3px]" tabIndex={0} aria-label="Sign-in panel"><div className="auth-card">
      {upgrade ? <PasskeyUpgrade options={upgrade} request={request} finish={finish}/> : choosing ? <div className="grid gap-[.6rem]">
        <h2>Let’s connect your server.</h2>
        <p className="text-[.8rem] text-muted">New to pninefive? Create a workspace with a passkey. You’ll return here to review the installation.</p>
        <button className="button primary" onClick={()=>{setLogin(false);choose(false);}}>Create a free account</button>
        <button className="button quiet compact" onClick={()=>{setLogin(true);choose(false);}}>Already have an account? Sign in</button>
        <small className="text-[.8rem] text-muted">Keep the installer open. Account access alone won’t install anything.</small>
      </div> : <>
      {connect && !admin && <button type="button" className="button quiet compact" disabled={working} onClick={()=>setLogin(!login)}>{login?"Need a workspace? Create account":"Already registered? Sign in"}</button>}
      {!admin && !connect && <div className="switcher" aria-label="Account access">
        <button type="button" className={login ? 'active' : ''} aria-pressed={login} disabled={working} onClick={() => setLogin(true)}>Sign in</button>
        <button type="button" className={!login ? 'active' : ''} aria-pressed={!login} disabled={working} onClick={() => {
          if(originalPage) location.assign(publicOrigin+'/app?signup');
          else {setLogin(false);setFailure('');}
        }}>Create account</button>
      </div>}
      <h2>{title}</h2>
      <p className="m-[.75rem_0_1.65rem] text-[.8rem] leading-[1.7] text-muted">{connect ? 'Keep the installer open. You’ll review the server after this step.' : login ? 'Welcome back. Continue with your saved passkey.' : 'Start with a workspace and save a passkey.'}</p>
      {error && <p className="error-message m-[.8rem_0] text-[.78rem]" role="alert">{error}</p>}
      {originalPage && !login ? <a className="button primary" href={publicOrigin+'/app?signup'}>Create account on pninefive.xyz</a> : login ? <>
        {useWindow && <p role="status" className="mb-4 text-[.8rem]">No passkey received. If you joined before the move, use your original passkey.</p>}
        {failure && <p className="error-message" role="alert">{failure}</p>}
        <form onSubmit={e=>{e.preventDefault();void signIn(useWindow?'window':'login');}}>
          <button className="button primary" disabled={working}>{working?'Working…':labels[mode]}</button>
          {originalPage && <a className="button secondary" href={publicOrigin+'/app?login'}>Sign in on pninefive.xyz</a>}
          {location.origin===publicOrigin && <button className="button secondary" type="button" disabled={working}
            onClick={()=>signIn(useWindow?'login':'window')}>{useWindow?'Retry on this page':'Use my old passkey'}</button>}
        </form>
      </> : <ActionForm label={labels.register} submit={async data=>{try { await authenticate('register',data); } catch (err) {throw friendlyPasskeyError(err);}}}>
          <label>Workspace name<Input name="name" value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})} maxLength={60} placeholder="Acme Engineering" required /></label>
          <label>Username<Input name="handle" value={draft.handle} onChange={e=>setDraft({...draft,handle:e.target.value})} maxLength={32} minLength={3} spellCheck={false} autoComplete="username webauthn" placeholder="acme-eng" required /></label>
      </ActionForm>}
      <details className="m-[1.15rem_0_0] text-[.73rem] text-muted [&_p]:mt-3 [&_p]:text-[.75rem] [&_strong]:text-text"><summary className="w-fit leading-[1.7] cursor-pointer">{login?'Can’t use your passkey?':'About your passkey'}</summary>
        {login && <p>Choose the device or password manager that holds your saved passkey.</p>}
        {login && location.origin===publicOrigin && <p>Pop-ups blocked? <button type="button" className="underline" disabled={working} onClick={()=>signIn('original')}>Try my old passkey on this page</button></p>}
        <PasskeyHelp/>
        {location.origin===publicOrigin && <p><a href={passkeyOrigin+(connect?'/connect':'/app')+location.search+location.hash}>Use the original sign-in page</a> if your browser cannot use your passkey here.</p>}
        {!login && <p>After signup, add a backup under Workspace &amp; account → Passkeys.</p>}
      </details>
      {!admin && <div className="auth-upcoming" aria-label="Upcoming sign-in options">
        <div className="flex justify-between items-center gap-3 pt-5 [border-top:1px_solid_var(--line)] text-[.7rem] text-muted"><span>More ways to sign in</span><small className="text-[.65rem] whitespace-nowrap">Coming soon</small></div>
        <div className="grid grid-cols-[1fr_1fr] gap-[.65rem] mt-[.8rem]"><button type="button" className={provider} disabled aria-label="Google sign-in, coming soon"><span className="text-[1.1rem] font-[650]" aria-hidden="true">G</span>Google</button>
          <button type="button" className={provider} disabled aria-label="GitHub sign-in, coming soon"><svg className="size-4" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.86c-2.78.6-3.37-1.18-3.37-1.18-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.89 1.52 2.34 1.08 2.91.82.09-.65.35-1.08.64-1.33-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.99 1.03-2.69-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.03a9.6 9.6 0 0 1 5 0c1.91-1.3 2.75-1.03 2.75-1.03.55 1.38.2 2.4.1 2.65.64.7 1.03 1.6 1.03 2.69 0 3.84-2.34 4.69-4.57 4.94.36.31.68.92.68 1.86v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2Z"/></svg>GitHub</button></div>
      </div>}
      {!connect && !admin && <a className="auth-demo block w-fit mt-[1.8rem] mx-auto mb-0 text-[.7rem] text-muted no-underline hover:text-text hover:underline" href="/demo">Just looking? Try the demo</a>}
      </>}
    </div></div></section>
  </main>;
}
