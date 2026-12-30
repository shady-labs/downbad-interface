# Unresolved direction

Assignments, open acceptance criteria and delivery evidence live on the
[project board](https://github.com/orgs/shady-labs/projects/1/views/2) and
linked issues. Read them live before planning. This file keeps direction only;
it is not a sprint schedule or a shipped-work archive.

## Current questions

- [Product review #150](https://github.com/shady-labs/downbad-interface/issues/150)
  tracks the customer journeys. Keep the physical phone check separate from
  synthetic coverage.
  [Contributor workflow #157](https://github.com/shady-labs/downbad-interface/issues/157)
  owns test and tooling cleanup across repositories.
- [Performance #45](https://github.com/shady-labs/downbad-interface/issues/45):
  measure actual route and chart costs before adding infrastructure or
  abstractions. Repeat equivalent workloads only when investigating a
  regression.
- [Compatibility #125](https://github.com/shady-labs/downbad-interface/issues/125):
  retain existing origins, commands and credentials. Retirement requires
  independent release evidence and an explicit decision.
- [Community probes #132](https://github.com/shady-labs/downbad-interface/issues/132):
  remain invite-only until consent, device behavior, matched readings, costs and
  removal are verified. Linux source builds and explicitly confirmed systemd
  user services extend the consenting-host pilot. Signed Linux worker updates
  use a separate protected release feed and explicit opt-in for existing hosts.
  Broader participation is unscheduled.
- [Regional monitoring](https://github.com/shady-labs/downbad-infra/issues/125):
  recheck outstanding coverage and policy decisions. Missing probes remain gaps.
- [Organizations #173](https://github.com/shady-labs/downbad-interface/issues/173):
  the API and web halves are built. Later stays unscheduled: viewer role, SSO,
  per-project roles beyond membership, moving a project between organizations
  and billing. Binding invitation acceptance to a verified email needs account
  email addresses first; today a live link is the proof.
- Observe GitHub import friction: empty pickers, rejected suggestions, duplicate
  attempts, quota and time to first reading. Additional framework templates need
  their own decision.
- Finish real Windows sign-out/reboot and native device checks where linked
  issues require them. Browser fixtures do not establish those results.

## Deferred proposals

The earlier roadmap proposed the following sequence. These are ideas, not
implementation commitments; select a customer problem and verify a small outcome
before expanding.

| Area                                   | First useful outcome                                           |
| -------------------------------------- | -------------------------------------------------------------- |
| Asset inventory and security findings  | Identify one asset, explain coverage and verify a fix.         |
| Host, Docker and configuration changes | Review recorded changes with explicit collection consent.      |
| Incidents and communication            | Coordinate responders and approve public updates.              |
| Vulnerability integrations             | Match advisory data to inventory and prioritize remediation.   |
| Identity and investigations            | Link access changes, findings and deployments with evidence.   |
| Assistant governance                   | Review tool scope, approvals, revocation and audit history.    |
| Cloud and Kubernetes                   | Compare posture and missing coverage within authorized scopes. |
| Preventive policies and MCP gateway    | Preview bounded policies with recovery controls.               |
| Recovery and reporting                 | Verify a recovery exercise and export evidence with gaps.      |
| Infrastructure management              | Preview, approve and verify one bounded operational change.    |

Other proposals remain unscheduled: custom status domains, service groups,
reliability reports, status badges, explicit network capacity and improved agent
diagnostics. Decide the first customer/source, alert fatigue controls, on-host
collection limits and pricing before growing the scope. Keep PostgreSQL until
measured limits justify another store.

Completed delivery notes and detailed older proposals are available in Git
history. Do not copy them back into a new archive folder.
