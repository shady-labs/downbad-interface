# Workspace regression checks

Use a disposable workspace with two servers, two same-name checks on different paths, a third unlinked endpoint and a manual status page. Keep private audit captures out of source control. The check IDs below cover the 75 follow-up items. The [original 44 checks](../ux-review) remain useful for earlier workflows.

| Package | What to verify |
| --- | --- |
| Destination | Check the server, endpoint, recipient, client and workspace before and after saving. |
| Status | Separate an observation from a decision, a failed refresh and an unknown result. |
| Consent | Preserve drafts, review the latest scope and confirm the exact action once. |
| Usability | Preserve focus and typed input. Check both themes, phone, tablet, desktop and 200% text. |

## Examples with simulated data

| | Desktop | Phone |
| --- | --- | --- |
| Light | [Link review](links-review-light-1366.png) | [Link review](links-review-light-390.png) |
| Graphite | [Link review](links-review-graphite-1366.png) | [Link review](links-review-graphite-390.png) |

## Repeatable checks

After building, run `node scripts/check-coverage.mjs` to check the interval before and after switching workspaces. Run `node scripts/check-ux-workspace.mjs` to check card boundaries at 200% text. Inspect the server buttons, Disconnect, the Infrastructure link, monitor diagnostics and email controls. Page width alone can hide clipping inside a card. See the 320px [Light](clients-light-320.png) and [Graphite](clients-graphite-320.png) examples with simulated clients.

For a physical check, open the demo on a phone with enlarged text, focus the recipient field with the keyboard open and dismiss it. Check that focus returns after cancelling Disconnect. With VoiceOver or TalkBack, confirm each action announces the correct target and that status changes are understandable without color. Record device, OS and results separately from browser emulation.

Run `npm test` and `npm run build` on Node 24. For the local browser checks, install Playwright separately, make Chrome available, then run `node scripts/check-NAME.mjs` using the names below. The browser checks use disposable data. Do not aim the enrollment journeys at a live tenant. The database journeys require the isolated API fixture described in the [test guide](../../README.md). Collect separate evidence for hosted checks and actual deployments.

| IDs | Acceptance criteria | Checks |
| --- | --- | --- |
| A1 A2 A11 A16 | Open the selected server from first steps. Distinguish standalone, server only and combined setup. Ask how to install before OS. Send a failed first probe to the exact check. | coverage, targets, onboarding |
| A3 A4 A7 A8 A9 A13 | A page-wide incident stays visible even when components pass. Show observed coverage, refresh failure and recovery. Preserve radar range across navigation and keep chart labels separated. | public, rendering tests |
| A5 A10 A12 A14 | Fit a long host and both decisions on a narrow screen. Distinguish similar cloud IDs. Preserve non-secret account drafts. | targets, onboarding |
| A6 A15 A17 | Show demo access and separate help destinations. Switching preview results must leave the primary action in place. | public, site tests |
| B1 B3 B4 | Copy the server name once. Review exact matches without a second create action. Cancel restores the draft. Link or unlink a single association without changing other names, history or monitoring. | links, unified |
| B2 B5 B6 B8 | Use the configured threshold. Never infer an outage from gaps. Label current status separately from history. Show age and UTC. Explain degraded HTTP responses with measured thresholds. | ux-monitors, monitor-flow, links, quality |
| B7 B17 B19 | Show an affected integration in context, distinguish no agent report from offline and prioritize recovery before optional setup. | ux-monitors, onboarding, telemetry tests |
| B9 B10 B11 | Preserve explicit ports and deliberate paths. Reset path independently. Switching between a website and TCP restores each draft until closing or changing server. | links, unified |
| B12 B13 B14 | Delay and fail the initial read, then retry. A failed refresh preserves recent observations. Reject invalid simulated addresses locally. | ux-monitors, ux-monitors.test.mjs |
| B15 B16 B18 | Test long names and distinct safe paths at 320, 760, 768, 820 and 1366 pixels, including 200% text. Inspect overflow inside the card. Open by keyboard and return to the original row. | ux-monitors |
| C1 C2 C3 C6 | Disambiguate private selections. Show consequences before confirmation. Test failed, empty and populated source lists. Preview actual service history. | publication, email, alert-publication tests |
| C4 C5 C8 C11 C12 | Fit row actions on mobile. Gate the rule on scope and verification. Identify the saved rule and its exact test deliveries even if results arrive out of order. | ux-workspace, email |
| C7 C13 C14 C15 | Start with five quick tasks. Search the full list. Escape restores focus. Channel switching preserves a rule name and Back restores its source without writing. | ux-workspace, email, targets |
| C9 C10 C16 | Preserve edited preview content. Require fresh consent after an intervening change. Wrap long names separately from status. | publication, ux-workspace |
| D1 D2 D3 D4 D7 D8 | Show one review per proposal, identity and grant duration. Distinguish setup methods. Switching clients clears incompatible instructions. Verify the last successful tool call for the credential. | assistants, access, API credential tests |
| D5 D6 D9 D14 D15 D16 D17 | Keep account tasks separate. Verify filters, visit and return, current limits and stale admin health. Keep the reports reader on demand. Exercise rename and backup independently. | access, admin-context, reports, passkeys |
| D10 D11 D12 D13 | Explain policy in the decision. Distinguish rejected plans, expired requests and temporary failures. Review replacing custom grants before creating credentials. | assistants, access |
| E1 E2 E3 | Confirm masked address and workspace before deciding. Preview does not opt in. Retry after 503. Stop one subscription explicitly. Test cancellation with synthetic mail. | email, [API](https://github.com/shady-labs/downbad-infra/pull/134) |
| E4 E5 E6 | Separate login, permissions, throttling and retry prompts. Check local remnants after failure. Report local updater state independently of dashboard sync. | [CLI](https://github.com/shady-labs/downbad-infra/pull/134) and [agent](https://github.com/shady-labs/downbad-agent/pull/43) suites |

## Release order

Verify agent downloads and signed pins. Deploy API migration 024 after 023 before serving the new consent screens. Verify production worker freshness and rerun the public smoke checks. Publish the CLI only from checked master and promote its installer separately after attestation verification. Roll back UI changes without disabling recipient stop links. Check [assistant guidance](https://github.com/shady-labs/downbad-skills/pull/34) after the dashboard changes.

Chrome viewport tests cover emulated phones. Manual screen reader usage, physical mobile keyboards and real inbox placement require separate checks.
