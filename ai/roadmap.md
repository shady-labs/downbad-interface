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
  [public launch #211](https://github.com/shady-labs/downbad-interface/issues/211)
  tracks verified admission, a private rehearsal, the limited cohort and opening
  applications with manual review. Start with the existing signed workers and
  pninefive's own health endpoint. The
  [publication review in #135](https://github.com/shady-labs/downbad-interface/issues/135)
  governs whether volunteer results can appear on radar. Customer dispatch
  remains off during this launch.
- [Smart probe selection and multi-region monitoring](https://github.com/shady-labs/downbad-infra/issues/205)
  is P1. Managed selection uses a stable Auto or pinned primary and a label for
  the observed location. Optional comparisons share one monitor and show
  per-location history. Rollout follows measured capacity. The primary owns
  alerts and missing coverage stays visible as a gap.
  [Regional monitoring #125](https://github.com/shady-labs/downbad-infra/issues/125)
  holds the earlier timing and location evidence.
- [New Delhi community checks for customer monitors](https://github.com/shady-labs/downbad-infra/issues/204)
  is P1. Use the same location picker after
  [matched pilot validation](https://github.com/shady-labs/downbad-infra/issues/164)
  and host approval for the expanded scope. Guard Mode admits one verified HTTPS
  endpoint. The existing paired host reviews that scope, then the owner opts in
  and selects Delhi on the monitor. Delhi appears as a comparison. Auto uses
  managed regions and normal alerts follow the managed primary. Expansion
  requires operator release approval. Website evidence remains provisional and
  retains its source and freshness.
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

## Security priority

[Security research and sequencing](../IDEAS.md) explains why host intrusion
detection and a private inbox come next. Website checks stay independent.
Validate the signal, consent, coverage and deletion before any live trial. AWS
evidence follows separately. Later investigation and response tools must
preserve those boundaries. Use the
[security board](https://github.com/orgs/shady-labs/projects/1/views/5) for
dependencies, owners and delivery state.

## Deferred proposals

Other proposals remain unscheduled: custom status domains, service groups,
reliability reports, status badges, explicit network capacity and improved agent
diagnostics. Decide the first customer/source, alert fatigue controls, on-host
collection limits and pricing before growing the scope. Keep PostgreSQL until
measured limits justify another store.

Completed delivery notes and detailed older proposals are available in Git
history. Do not copy them back into a new archive folder.
