import {PasskeyHelp, friendlyPasskeyError, requirePasskeys} from './Passkeys.tsx';
import {announceChange} from '../../shared/access.tsx';
import { Input } from '../../shared/controls.tsx';
import { useState } from 'react';
import { ActionForm } from '../../shared/components.tsx';
import { ThemeButton } from '../../shared/preferences.tsx';
import type { Request } from '../../shared/http.ts';
import {ErrorRain} from './ErrorRain.tsx';

export default function Auth({ request, complete, initialLogin, admin, connect, error }: {
  request: Request; complete(): void; initialLogin: boolean; admin: boolean; connect?: boolean; error?: string;
}) {
  const [login, setLogin] = useState(initialLogin || admin);
  const [choosing,choose]=useState(Boolean(connect && !admin));
  const [draft, setDraft] = useState({name:'', handle:''});
  const title = admin ? 'Confirm admin access' : login ? 'Sign in' : 'Create account';

  async function authenticate(form: FormData) {
    const key = requirePasskeys();
    const route = login ? '/app/auth/login' : '/app/auth/register';
    const payload = Object.fromEntries(form);
    const credential = login
      ? await navigator.credentials.get({ publicKey: key.parseRequestOptionsFromJSON(
          await request<PublicKeyCredentialRequestOptionsJSON>(route + '/options', 'POST', payload)) })
      : await navigator.credentials.create({ publicKey: key.parseCreationOptionsFromJSON(
          await request<PublicKeyCredentialCreationOptionsJSON>(route + '/options', 'POST', payload)) });
    if (!(credential instanceof PublicKeyCredential)) throw new Error('Select a passkey and try again.');
    await request(route + '/verify', 'POST', credential.toJSON());
    setDraft({name:'', handle:''});
    announceChange('session');
    if (admin) location.replace('/admin');
    else complete();
  }

  return <main className="auth-layout">
    <section className="auth-brand">
      <div className="auth-copy"><h1>{connect ? <>Connect<br/><span className="auth-purple">your server.</span></> : <><span className="auth-yellow">Know</span> when<br/>things go<br/><span className="auth-purple">down bad.</span></>}</h1>
        <p>{connect?'Choose your workspace. Review the server. Verify its first report.':'Your endpoints, servers and status pages. One place to keep an eye on them.'}</p>
      </div>
      <ErrorRain/>
    </section>
    <section className="auth-content" aria-label="Account access">
      <div className="auth-tools"><ThemeButton iconOnly /></div>
      <div className="auth-scroll" tabIndex={0} aria-label="Sign-in panel"><div className="auth-card">
      {choosing ? <div className="account-entry">
        <h2>Let’s connect your server.</h2>
        <p>New to down bad? Create a workspace with a passkey. You’ll return here to review the installation.</p>
        <button className="button primary" onClick={()=>{setLogin(false);choose(false);}}>Create a free account</button>
        <button className="button quiet compact" onClick={()=>{setLogin(true);choose(false);}}>Already have an account? Sign in</button>
        <small>Keep the installer open. Account access alone won’t install anything.</small>
      </div> : <>
      {connect && !admin && <button type="button" className="button quiet compact" onClick={()=>setLogin(!login)}>{login?"Need a workspace? Create account":"Already registered? Sign in"}</button>}
      {!admin && !connect && <div className="switcher" aria-label="Account access">
        <button type="button" className={login ? 'active' : ''} aria-pressed={login} onClick={() => setLogin(true)}>Sign in</button>
        <button type="button" className={!login ? 'active' : ''} aria-pressed={!login} onClick={() => setLogin(false)}>Create account</button>
      </div>}
      <h2>{title}</h2>
      <p className="auth-intro">{connect ? 'Keep the installer open. You’ll review the server after this step.' : login ? 'Welcome back. Continue with your saved passkey.' : 'Start with a workspace and save a passkey.'}</p>
      {error && <p className="error-message" role="alert">{error}</p>}
      <ActionForm key={String(login)} label={login ? 'Sign in with a passkey' : 'Create account with a passkey'} submit={async data=>{try { await authenticate(data); } catch (err) {throw friendlyPasskeyError(err);}}}>
        {!login && <>
          <label>Workspace name<Input name="name" value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})} maxLength={60} placeholder="Acme Engineering" required /></label>
          <label>Username<Input name="handle" value={draft.handle} onChange={e=>setDraft({...draft,handle:e.target.value})} maxLength={32} minLength={3} spellCheck={false} autoComplete="username webauthn" placeholder="acme-eng" required /></label>
        </>}
      </ActionForm>
      <details className="auth-help"><summary>{login?'Can’t use your passkey?':'About your passkey'}</summary>
        {login && <p>Retry a cancelled prompt or choose another device in your browser. Open the same address you used to register.</p>}
        <PasskeyHelp/>
        {!login && <p>After signup, add a backup under Workspace &amp; account → Passkeys.</p>}
      </details>
      {!admin && <div className="auth-upcoming" aria-label="Upcoming sign-in options">
        <div className="auth-divider"><span>More ways to sign in</span><small>Coming soon</small></div>
        <div className="auth-providers"><button type="button" disabled aria-label="Google sign-in, coming soon"><span aria-hidden="true">G</span>Google</button>
          <button type="button" disabled aria-label="GitHub sign-in, coming soon"><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.86c-2.78.6-3.37-1.18-3.37-1.18-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.89 1.52 2.34 1.08 2.91.82.09-.65.35-1.08.64-1.33-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.99 1.03-2.69-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.03a9.6 9.6 0 0 1 5 0c1.91-1.3 2.75-1.03 2.75-1.03.55 1.38.2 2.4.1 2.65.64.7 1.03 1.6 1.03 2.69 0 3.84-2.34 4.69-4.57 4.94.36.31.68.92.68 1.86v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2Z"/></svg>GitHub</button></div>
      </div>}
      {!connect && !admin && <a className="auth-demo" href="/demo">Just looking? Try the demo</a>}
      </>}
    </div></div></section>
  </main>;
}
