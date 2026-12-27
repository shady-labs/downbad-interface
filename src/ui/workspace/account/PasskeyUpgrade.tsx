import {useEffect, useRef, useState} from 'react';
import {nativeEnrollment} from './passkeyWindow.ts';
import type {Request} from '../../shared/http.ts';
import {requirePasskeys} from './Passkeys.tsx';

// A successful login already created the session. No outcome of this optional
// ceremony can revoke it or remove the credential that just worked.
export default function PasskeyUpgrade({options,request,finish}:{
  options: PublicKeyCredentialCreationOptionsJSON; request: Request; finish():void;
}) {
  const [status,setStatus]=useState<'ready'|'saving'|'failed'|'saved'>('ready');
  const pending=useRef<AbortController|null>(null);
  const heading=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{
    heading.current?.focus();
    return ()=>pending.current?.abort();
  },[]);
  async function save() {
    if (pending.current || status==='saved') return;
    const {signal}=pending.current=new AbortController();
    setStatus('saving');
    try {
      if(!nativeEnrollment(options, location.origin)) throw new Error();
      const key=requirePasskeys();
      const saved=await navigator.credentials.create({publicKey:key.parseCreationOptionsFromJSON(options),signal});
      if (!(saved instanceof key)) throw new Error();
      const result=await request<{ok:boolean}>('/app/auth/passkeys/verify','POST',saved.toJSON(),signal);
      if (!result?.ok) throw new Error();
      setStatus('saved');
    } catch {
      if(!signal.aborted) setStatus('failed');
    } finally {pending.current=null;}
  }
  return <>
    <h2 ref={heading} tabIndex={-1}>You’re signed in.</h2>
    <p className="my-5 text-[.85rem] leading-[1.6]" role="status">
      {status==='saved' ? 'Passkey saved. Next time, sign in directly on pninefive.xyz.' :
       status==='failed' ? 'We couldn’t confirm the new passkey. Your original one still works. You can try again under Workspace & account → Passkeys.' :
       'Save a passkey for pninefive.xyz to sign in here next time. Your original passkey will keep working.'}
    </p>
    <div className="grid gap-3">
      {(status==='ready'||status==='saving') && <button className="button primary" disabled={status==='saving'} onClick={save}>
        {status==='saving'?'Saving…':'Save passkey'}
      </button>}
      <button className={status==='ready'||status==='saving'?'button quiet':'button primary'} disabled={status==='saving'} onClick={finish}>
        {status==='ready'||status==='saving'?'Not now':'Continue'}
      </button>
    </div>
  </>;
}
