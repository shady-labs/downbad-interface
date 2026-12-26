import {useState} from 'react';
import {Brand} from '../shared/components';
import {ThemeButton, useDocumentTheme} from '../shared/preferences';

export default function VerifyEmail({confirm}:{confirm:()=>Promise<boolean>}) {
  useDocumentTheme();
  const [state,set]=useState<'ready'|'busy'|'verified'|'expired'|'error'>('ready');
  async function verify() {
    set('busy');
    try { set(await confirm() ? 'verified' : 'expired'); }
    catch { set('error'); }
  }
  return <main className="machine-connect">
    <div className="auth-heading"><Brand/><ThemeButton/></div>
    <section className="card card-body">
      <small>EMAIL ALERTS</small>
      {state==='verified' ? <>
        <h1>Email verified.</h1>
        <p role="status">You’re done. The workspace owner can now save the alert rule. You can close this tab.</p>
      </> : state==='expired' ? <>
        <h1>Link unavailable.</h1>
        <p role="alert">This link may have expired or already been used. Ask the workspace owner to check the address and send a fresh link if needed.</p>
      </> : <>
        <h1>Receive email alerts?</h1>
        <p>Verify only if you expected this invitation. This lets the workspace send alerts to this address. It grants no dashboard access.</p>
        {state==='error' && <p role="alert">Unable to confirm. Please retry or contact the workspace owner.</p>}
        <button type="button" className="button primary" disabled={state==='busy'} onClick={()=>void verify()}>
          {state==='busy'?'Verifying…':'Verify email'}</button>
        <p className="hint">If you didn’t request alerts, close this page.</p>
      </>}

    </section>
  </main>;
}
