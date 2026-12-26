import {useCallback, useEffect, useRef, useState} from 'react';
import {Input} from '../shared/controls';
import {ActionForm, field, time} from '../shared/components';
import {type Request} from '../shared/http';
import {useResource} from '../shared/useResource';

export function PasskeyHelp() {
  return <p className="hint">Your device or password manager saves a passkey for <strong>{location.hostname}</strong>. Sync depends on your provider. Use this address to sign in. Without a working passkey, there is no password or email reset.</p>;
}

export function requirePasskeys(){
  const key=window.PublicKeyCredential;
  if (!key?.parseCreationOptionsFromJSON || !key.parseRequestOptionsFromJSON || !navigator.credentials)
    throw new Error('Open down bad in a current browser that supports passkeys.');
  return key;
}

export function friendlyPasskeyError(error: unknown) {
  if (error instanceof DOMException && error.name==='NotAllowedError')
    return new Error('Passkey prompt cancelled or unavailable. Try again or choose another device.');
  if (error instanceof DOMException && error.name==='InvalidStateError')
    return new Error('That passkey may already be registered. Choose a different device or security key.');
  return error;
}

export function Passkeys({request}:{request:Request}) {
  const path='/app/auth/passkeys/';
  const load=useCallback((signal:AbortSignal)=>request<{passkeys:{createdAt:number;id?:string;label?:string;lastUsed?:number}[]}>(path+'list','POST',{},signal),[request]);
  const {data,error,refresh}=useResource(load,0);
  const [saved,setSaved]=useState(false);
  const pending=useRef<AbortController|null>(null);
  useEffect(()=>()=>pending.current?.abort(),[]);
  async function add(){
    const key=requirePasskeys();
    const {signal}=pending.current=new AbortController();
    setSaved(false);
    try {
      const options=await request<PublicKeyCredentialRequestOptionsJSON>(path+'options','POST',{},signal);
      const verified=await navigator.credentials.get({publicKey:key.parseRequestOptionsFromJSON(options),signal});
      if (!(verified instanceof key)) throw new Error('Verify your current passkey to continue.');
      const creation=await request<PublicKeyCredentialCreationOptionsJSON>(path+'register','POST',verified.toJSON(),signal);
      const backup=await navigator.credentials.create({publicKey:key.parseCreationOptionsFromJSON(creation),signal});
      if (!(backup instanceof key)) throw new Error('No passkey was selected.');
      const response=await request<{ok:boolean}>(path+'verify','POST',backup.toJSON(),signal);
      if(!response?.ok) throw new Error('Could not confirm the backup. Check your saved passkeys before retrying.');
      setSaved(true);
      refresh();
    } catch(error){throw friendlyPasskeyError(error);}
    finally {pending.current=null;}
  }
  return <div className="dev-tools">
    <PasskeyHelp/>
    {error && <p role="alert">Couldn’t check your passkeys. <button className="button secondary compact" onClick={refresh}>Retry</button></p>}
    {data && <details><summary>Saved passkeys ({data.passkeys.length})</summary>
      {data.passkeys.map(({id,label,createdAt,lastUsed},index)=><section key={id??index} className="card card-body">
        <strong>{label||'Unnamed passkey'}</strong>
        <p>Created {time(createdAt)} · Last used {lastUsed?time(lastUsed):'not recorded'}</p>
        {id && <details key={label}><summary>Edit label</summary>
          <ActionForm label="Save label" submit={async form=>{
            const response=await request<{ok:boolean}>(path+'label','POST',{id,label:field(form,'label').trim()});
            if(!response.ok)throw new Error('Could not save this label.');
            refresh();
          }}>
            <label>Passkey label (optional)<Input name="label" defaultValue={label??''} maxLength={48} autoComplete="off" placeholder="Backup security key"/></label>
          </ActionForm>
        </details>}
      </section>)}</details>}
    <p>Verify with an existing passkey first. Then choose a different device or security key in the second prompt.</p>
    {saved && <p role="status">Backup passkey saved.</p>}
    <ActionForm label="Add backup passkey" submit={add}><p className="hint">Before replacing your device, open {location.host} in a private window and test signing in with the backup. Keep this session open.</p></ActionForm>
  </div>;
}
