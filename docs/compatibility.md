# pninefive compatibility

See the [service inventory and rollback decisions](technical-rebrand) before changing any hostname or publisher.

Use [pninefive.xyz](https://pninefive.xyz), its [API](https://pninefive.xyz/openapi.json), [MCP endpoint](https://pninefive.xyz/mcp) and [public status page](https://pninefive.xyz/status/pilot). One domain keeps navigation and browser approvals together. Keep the original passkey domain and its related-origin document online.

## Moving a passkey

1. Open [sign-in](https://pninefive.xyz/app?login) and choose **Can’t use your passkey? → Use my old passkey**. Confirm in the original window on overline-pilot.vercel.app. If pop-ups are blocked, try the old key on this page in a browser that supports related origins. After a failed attempt, **Open original sign-in page** also allows separate sign-in.
2. You are already signed in on pninefive.xyz after the window succeeds. If you already saved a pninefive.xyz key on any device, you go straight to your workspace. Otherwise, choose **Save passkey** to add one, or **Not now** to keep working. Only **Passkey saved** confirms a new key. If the device prompt closes, choose **Try again**. For an expired request, choose **Verify old passkey**, then **Save passkey**. This uses the signed-in backup flow. It never retries a submitted credential automatically.
3. Next time choose **Sign in with a passkey** on pninefive.xyz. Test in a second browser session before changing devices. Keep the original key.

To add a key on another device, open **Workspace & account → Passkeys → Add backup passkey**. If needed, choose **Verify with my old passkey in a separate window**.

A fingerprint prompt can succeed without the browser returning a new passkey. If you see **No new passkey received**, keep the original key and session. Retry with another password manager if offered, or use the old-key flow in a second browser. On a Mac you can try Safari with Apple Passwords. Wait for **Passkey saved** before testing direct sign-in.

If the device reports an existing key, try direct sign-in from a separate browser session. A duplicate notice alone does not confirm migration. If the server response was lost, check your saved keys first. Keep the original session open.

To add the key later from a signed-in session, open **Workspace & account → Passkeys → Add backup passkey**. Select **Verify with my old passkey in a separate window** and choose **Verify and add**. The existing eight-key limit still applies. No account, workspace or passkey is deleted. Existing users must approve creation on their device. No password or email recovery is added.

### Passkey migration in God Mode

Open **God Mode → Users** and filter by Migrated, Pending or Unknown. The percentage always uses every account, including suspended accounts and accounts outside the filter. Expand **How we count accounts** for the tracking start date. All times use your browser’s time zone.

- **Migrated** means a successful sign-in with a pninefive.xyz passkey since tracking began. Using an old key again updates the latest old-key sign-in without undoing that confirmation.
- **Pending** means we identified a key but haven’t seen a native sign-in yet. Saving a key or proving a backup is insufficient. Test the new key from another browser session while keeping the first session open.
- **Unknown** means there’s no reliable evidence yet. This can include users who moved before tracking started. The next verified sign-in supplies evidence.

Keep both origins active. Review retirement separately after everyone has migrated and 30 continuous days have passed without observed old-key sign-ins. A gap in tracking restarts that observation period. No setting here turns off access.

The original site retains its RP for old clients and in-progress authorizations. Start new standalone signups at pninefive.xyz. Keep the dual-RP API live even during a web rollback.

## What users should run

| Product | Existing identifier | What remains compatible |
| --- | --- | --- |
| pninefive CLI | `downbad` | `downbad.yaml`, saved logins and automation |
| pninefive agent | `downbad-agent` | Service names, update journal, signed binaries and the original machine enrollment |
| pninefive MCP | `downbad mcp` or the hosted endpoint | Existing client entries, workspace grants and skill IDs |

Keep a grant on its issuing origin. A new login uses the new domain. To switch an old CLI connection, sign in again and review the selected workspace and permissions. Use a separate MCP grant. No registration or service restart is needed for the name change.

The current browser flow is a scoped device authorization with explicit human approval. There is no separate public OAuth provider. Directory names such as `pninefive`, `pninefive-agent` and `pninefive-mcp` are proposed aliases. Do not install packages on the strength of a matching name alone. [Distribution review](https://github.com/shady-labs/downbad-skills/issues/14) tracks publisher verification and directory submissions.

## Maintainer decision

Retain the following technical IDs. Renaming a publisher can invalidate the existing signed download path even if a website redirects correctly.

| Proposed label | Current binding | Before changing the binding |
| --- | --- | --- |
| pninefive-interface | downbad-interface and the existing web project | Preserve the pilot proxy, sign-in fallback, API routes, DNS aliases and links to issues. |
| pninefive-infra | downbad-infra and the existing API project | Update the exact production migration guard, CLI attestation policy and Go imports together. Check the old workflow identity against older releases. Keep exactly one scheduler. |
| pninefive-agent | downbad-agent | Existing helpers fetch a fixed repository. Maintain that endpoint and the verification key. Test a bridge release on all three operating systems first. |
| pninefive-skills | downbad-skills | Keep installation locators and all seven skill IDs resolvable. Check discovery and avoid duplicate entries in clients. |

Use the [live board](https://github.com/orgs/shady-labs/projects/1) and [rollout evidence](https://github.com/shady-labs/downbad-interface/issues/116) when coordinating changes. Keep previous tags, asset bytes, issue history, service configuration, database schema and secrets intact. Roll web and API back independently to a known healthy deployment. If an agent release misbehaves, pause local automatic updates and ship a signed forward fix. Never rewrite a tag.
