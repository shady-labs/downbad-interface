# Releasing pninefive web

## Production filter

GitHub CI runs on every PR. Pushes to master compare the complete before and
after trees with `bash .github/deployment.sh BASE HEAD`. Top-level Markdown,
legacy Markdown under `docs/`, Markdown under `ai/` and files under `tests/`
qualify for skipping. `ai/` contains current guidance only and is excluded from
the Vercel upload. Renames check both paths: moving runtime source into `ai/`
still requests a build. Missing history, configuration, scripts, unknown paths,
mixed changes and migrations request a build. Recheck exclusions if build inputs
change.

Direct Git production deployments are disabled to prevent duplicates. A separate
job without checkout posts once to the project's master-only Vercel hook using
the repository secret `VERCEL_MASTER_HOOK`. Keep the URL private. Rotate by
creating a new master hook, replacing that single repo secret, verifying the
next runtime deployment and deleting the old hook. To roll back, remove the
Production workflow and restore the master flag and branch test together in one
PR. Never run both triggers. Confirm the deployed revision before any manual
recovery.

## Branches

Use a short-lived branch such as `fix/login` for routine work. For a hosted
Vercel preview, start from `master` with `git switch -c preview/login` and push
that branch. Use a single name after `preview/`. Each push to that branch
requests a new build and shares the team deployment quota.

Keep related changes together. Before any manual retry, run
`bash scripts/release/check-production.sh` on current master with authenticated
Vercel CLI and jq. This only reads production metadata. Stop if already live,
busy, unchanged or uncertain. Coordinate one release owner and check GitHub CI
and Vercel immediately before retrying. Never retry blindly after a timeout or
quota rejection. A deliberate environment-only redeploy needs a separate
decision.

For a routine PR, wait for GitHub checks. For an opted-in preview, also verify
the Vercel build matches the PR head. After merging, check the Production
workflow decision first. A skip leaves the previous release live. A hook
acknowledgment only confirms queuing. Check Vercel for completion and compare
the deployed commit with master. If the team reaches its deployment limit, check
capacity and the latest commit before retrying production.

The Production workflow requests a build of the latest `master` for runtime
changes in `team-shady/cockblock`. Only `preview/*` branches request preview
URLs. GitHub CI runs on every PR. Run the
[local checks](../README.md#formatting-and-checks) before merging. Vercel builds
do not run the full test suite. Set the preview API origin to an isolated API
before testing the gateway.

## Live pilot routing

Use [pninefive.xyz](https://pninefive.xyz) for the website, dashboard, guides,
/mcp and /v1. Keep the original Vercel router for earlier clients, passkeys and
the scheduler. The API project remains the direct destination for provider
webhooks and internal jobs. Do not change the original RP ID or give previews
production origins. After deploying, check the original RP’s
`/.well-known/webauthn` for the single pninefive origin and test both passkey
paths before retiring any compatibility routes.

The existing Supabase database and the single 30-second Cron job are unchanged.
Cron still posts to the pilot's /internal/tick. Keep the original pilot origin
for passkeys. The restricted database connection, CA and worker token are
configured on the production API. Never put them in previews. After a release
check /health for both services online, /app, /demo, /status/pilot and
/install.sh. Verify the worker heartbeat advances.

For a service regression restore its previous working team deployment. For a
routing failure promote the last compatible combined deployment from the
personal project's history after checking schema compatibility. Keep one
scheduler. The router source is in
[the web repository](https://github.com/shady-labs/downbad-interface/blob/master/deploy/pilot/config.json).
To rebuild it, copy only that file to .vercel/output/config.json in an empty
directory linked to the personal pilot, set .vercel/output/builds.json to
`{"target":"production"}`, stage with
`vercel deploy --prebuilt --prod --skip-domain`, test the candidate, then
promote it. No router deployment is needed for normal releases.

Formatting must pass before push. `npm run setup` enables the local pre-push
hook; CI and the pre-push hook run `npm run check`, including formatting,
typecheck/build, architecture and regression checks once.
