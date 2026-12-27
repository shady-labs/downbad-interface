# pninefive compatibility

Use [pninefive.xyz](https://pninefive.xyz), its [API](https://pninefive.xyz/openapi.json), [MCP endpoint](https://pninefive.xyz/mcp) and [public status page](https://pninefive.xyz/status/pilot). One domain keeps navigation and browser approvals together. Keep the original passkey domain and its related-origin document online. If direct login fails, choose **Open passkey window**. The original site prompts for the saved passkey. Only pninefive.xyz receives the session. Users can also sign in separately on the original site under **Can’t use your passkey?**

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
