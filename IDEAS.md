# Security roadmap

**Next decision** · Can a small team spot suspicious access while its service is
still up? Test that on one Linux host first. Website monitoring covers a
different question. Keep certificate, TLS, header, DNS and registration warnings
independent of the host pilot.

This is a proposal. Use the
[security board](https://github.com/orgs/shady-labs/projects/1/views/5) for live
status. No host, organization or cloud account is enrolled by this plan.

## What an owner should see

> **Unexpected access followed by a privilege change**
>
> One server · two observations · uptime healthy
>
> Check whether the account change was planned. Review the timeline privately.

Provide source, time, uncertainty, collector freshness and the next safe check
in the authenticated dashboard. Give the owner a way to acknowledge, explain an
expected change with an expiry, or escalate privately. Require fresh evidence to
verify recovery. Acknowledgement, silence and a successful HTTP response cannot
close a case.

## First experiment

[Linux and Docker](https://github.com/shady-labs/downbad-agent/issues/17) and
[private review](https://github.com/shady-labs/downbad-interface/issues/54)
share one synthetic test. Ten minutes is a starting hypothesis. Tune it against
labelled examples before any wider use.

| Synthetic observation                                                                                                                         | Expected outcome                                                                                        |
| --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Successful login outside an approved baseline, followed within ten minutes by a privilege change on the same project, host and scoped account | One private case for review with both events. Never call it a confirmed intrusion.                      |
| First observation without a baseline, expected deploy, isolated resource spike, different accounts or different tenants                       | No combined alert. Explain insufficient evidence and never combine tenants.                             |
| Duplicate, late or out-of-order events                                                                                                        | One case for an eligible sequence, with original times. Flag skew and ambiguous ordering.               |
| Short-lived container or isolation change                                                                                                     | Preserve the observed change and reversal. Distinguish an approved redeploy from an unexplained change. |
| Reader disabled, permissions lost, events dropped or heartbeat missing                                                                        | Show the affected interval and source. Keep previous findings open and continue ordinary metrics.       |

## Design boundaries

1. **Permission first.**
   [API #198](https://github.com/shady-labs/downbad-infra/issues/198) needs a
   durable owner grant and separate host permission per source. Keep enrollment,
   upgrades, website findings and runtime subscriptions independent. Deny
   impersonation. Recheck membership and grant revisions on reads, writes and
   retries.
2. **Keep data small.** The
   [existing optional telemetry policy](https://github.com/shady-labs/downbad-infra/blob/master/docs/optional-telemetry.md)
   does not authorize expanded collection. Keep the metrics contract strict.
   Agree a separate versioned schema and lifetimes before accepting anything.
   Follow
   [OWASP logging guidance](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)
   and
   [joint event logging guidance](https://www.cyber.gov.au/publication/best-practices-for-event-logging-and-threat-detection).
   Minimize before buffering. Scope identifiers to the project. On revocation
   stop intake and delivery, expire local grants offline and prove deletion
   across queues, history, derived cases and restores.
3. **Protect the owner.**
   [Group once](https://github.com/shady-labs/downbad-infra/issues/199) and use
   a
   [separate subscription](https://github.com/shady-labs/downbad-infra/issues/200)
   for generic private webhook notices. Use a local sink in tests. No email
   expansion, public page updates, new MCP access, automatic containment or
   remote commands.
   [Assistant guidance](https://github.com/shady-labs/downbad-skills/issues/51)
   must work from authorized evidence alone.

## Research and tradeoffs for intrusion detection

A site can return HTTP 200 while someone gains unexpected access to its host.
Start with a narrower question. Can we explain a suspicious sign-in followed by
a privilege change on one server, while keeping normal deployments quiet? Keep
availability, suspicious activity and monitoring coverage separate.

### Linux and Docker first

Use the installed agent for opt-in transport and collector health. An
operator-controlled local reader can emit selected authentication, privilege and
service events. Broad
[system journal access](https://www.freedesktop.org/software/systemd/man/latest/journalctl.html)
can expose other users’ messages. Filter at the source. Verify the
[journal cursor](https://www.freedesktop.org/software/systemd/man/latest/sd_journal_seek_head.html)
after restart because seeking can land on a nearby entry. Even an exact match
cannot rule out
[rate limiting or volatile storage](https://www.freedesktop.org/software/systemd/man/latest/journald.conf.html).
A compromised host may suppress its own evidence. Check for missing reports from
the backend.

Keep Docker snapshots for inventory. A container can start and stop between
snapshots. Pair them with a filtered lifecycle feed where an authorized host
operator already has access. Avoid granting the agent
[root-equivalent Docker group membership](https://docs.docker.com/engine/install/linux-postinstall/)
or mounting the daemon socket.
[Docker events](https://docs.docker.com/reference/cli/docker/system/events/)
return only the last 256 events on historical lookup. Simulate a longer
disconnect, reconcile current inventory and retain the unobserved interval as a
gap.

For customers already running Falco, accept selected local detections before
considering a new kernel sensor.
[Falco alerts](https://falco.org/docs/concepts/outputs/channels/) can include
command lines in both text and structured fields. Construct fresh records from
approved event types, rule versions, times and project-scoped identifiers before
buffering. Exclude raw logs, arguments, environment values and secrets. Track
[capture losses and output queue drops](https://falco.org/docs/concepts/metrics/)
separately.

### Cloud evidence and timing

Pilot
[IAM role changes](https://docs.aws.amazon.com/IAM/latest/UserGuide/cloudtrail-integration.html)
through a narrowly scoped read-only role with a
[unique external ID per customer](https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html).
[CloudTrail Event history](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/view-cloudtrail-events.html)
covers 90 days of management events per Region. It excludes data events such as
individual object reads.
[LookupEvents](https://docs.aws.amazon.com/awscloudtrail/latest/APIReference/API_LookupEvents.html)
allows two requests per second per account per Region. Budget retries and
pagination together. Record uncovered Regions and delayed delivery. A role
change alone cannot establish data theft.

Follow the
[OpenTelemetry log model](https://opentelemetry.io/docs/specs/otel/logs/data-model/)
by separating event time from observation time. Record backend receipt
separately. Deduplicate replayed IDs and flag clock skew. Correlate only within
a project using reliable identity or workload links.

### Evidence before rollout

Run detections silently against synthetic suspicious sequences and routine
maintenance. Adapt
[Google SRE’s alert evaluation](https://sre.google/workbook/alerting-on-slos/)
to measure precision among reviewed alerts, recall on labelled fixtures, false
alerts per 100 observed host-days, duplicate rate and p95 notification delay.
Record sample sizes and unknown outcomes. Compare CPU, memory, disk, bandwidth,
drops and uptime cadence with collection disabled and enabled under idle, burst
and offline conditions.

Following [NIST SP 800-61r3](https://csrc.nist.gov/pubs/sp/800/61/r3/final),
assign a responder, show evidence and uncertainty, document containment
decisions and verify recovery. Keep disruptive actions under human control. A
quiet collector cannot establish recovery.

## Go or stop

API and agent owners set numerical
[resource and cost limits](https://github.com/shady-labs/downbad-infra/issues/39)
before testing. Record the disabled baseline, fixture mix, duration,
denominators and p50/p95 for source to receipt, grouping and delivery. Test
ordinary uptime checks under the same load. Missing limits or regressions block
expansion. Keep existing Go and PostgreSQL infrastructure until measurements
justify a change.

The [pilot review](https://github.com/shady-labs/downbad-infra/issues/201)
requires all declared positive fixtures to match, zero alerts on negative
controls, no duplicates, leaks or unauthorized reads, and visible loss.
Demonstrate disable, purge and restore, then repeat with fresh data. Stop on any
failed gate. The release owner and an independent reviewer must document
evidence and residual risk before requesting a separately approved pilot.
Synthetic success cannot establish a production false-positive rate.

## After the first case

| Sprint | Decision to make                                                                                                                                                                                                                                    |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 5.5    | Can an owner understand and safely dismiss or escalate one Linux case, including optional Docker context?                                                                                                                                           |
| 6      | Can [responders](https://github.com/shady-labs/downbad-infra/issues/81) coordinate privately? Separately compare [AWS management events](https://github.com/shady-labs/downbad-infra/issues/202) with existing evidence before connecting anything. |
| 6.5    | Which [inventory and integration findings](https://github.com/shady-labs/downbad-infra/issues/82) help verify a deployed fix?                                                                                                                       |
| 7      | Can we validate [identity links](https://github.com/shady-labs/downbad-infra/issues/83) and correct [cross-source investigations](https://github.com/shady-labs/downbad-infra/issues/84) without widening assistant access?                         |
| 7.5    | Can an owner review and revoke one [assistant grant](https://github.com/shady-labs/downbad-infra/issues/85)?                                                                                                                                        |
| 8      | What additional [cloud and Kubernetes](https://github.com/shady-labs/downbad-infra/issues/86) coverage justifies its cost and permissions?                                                                                                          |
| 8.5    | Which [policies](https://github.com/shady-labs/downbad-infra/issues/87) work in observation mode before enforcement is considered?                                                                                                                  |
| 9      | Can a [restore exercise](https://github.com/shady-labs/downbad-infra/issues/88) prove recovery and respect deletions?                                                                                                                               |
| 9.5    | Can an operator approve and [reverse one change](https://github.com/shady-labs/downbad-infra/issues/89) on a disposable workload?                                                                                                                   |

Sprint numbers show order. Later approvals, paid services and production changes
remain separate decisions.
