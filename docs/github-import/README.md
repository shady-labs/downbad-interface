# Import from GitHub

Open **Add monitoring → Import from GitHub** in a direct workspace session. The dashboard route is `/app#monitors?github`. A disabled pilot offers a manual URL. Demo and administrator visits never start OAuth. Use a disposable fixture for testing.

1. Connect your own account. Approve only selected repositories via **Manage GitHub access** and refresh after any organization approval. A teammate needs their own authorization.
2. Search by name. **Monitor** reads a bounded set of project files from the selected repository. Pick one service, then confirm the public production HTTPS URL. A suggested origin is evidence to review. Use a heartbeat for a worker or private checks for an internal service.
3. Review the service, revision, production address, check location, interval and matching alert count. Reuse keeps the existing monitor. A suitable deployed route needs no code change. On supported Next.js layouts, inspect the exact route and test before choosing **Open setup PR**. No automatic merge or hosting change.
4. Review, merge and deploy through your normal process. Return to the repository and choose **Resume setup**. A missing deployment signal can require manual confirmation of the merged deployment and a live route check. A different deployment, permission change or changed branch requires fresh review. After a failed deployment, redeploy and choose **Retry after redeploy**. A failed first reading is a monitor result, distinct from setup failure.
5. **Cancel setup** stops one pending job. **Disconnect GitHub** stops your pending imports here. Remove any remaining grants in GitHub. Close the PR or revert a merged route through normal code review. Pause or delete existing checks separately in Monitors. Disabling the API pilot stops new imports and leaves active monitors in place.

The dashboard strips callback parameters before rendering. The callback is consumed once through the workspace-scoped API. Keep tokens, OAuth codes, private repository data, diffs and URLs out of logs, analytics, screenshots and Git. The web gateway has no GitHub credentials. Deploy the API first and keep the pilot limited to explicitly authorized workspaces.

## Vercel setup

Connect the default branch to production. Enable GitHub deployments in Vercel’s Git integration and [system environment variables](https://vercel.com/docs/environment-variables/system-environment-variables). Enter the permanent production URL. Keep preview and build URLs out of your monitor.

Merge the reviewed Next.js PR. Setup waits for the production deployment and checks that its build fingerprint is live at your URL. You can leave and resume later. If reporting is delayed the dashboard keeps watching, even when **Verify live endpoint** appears. Use that button only after confirming the reviewed release is live. If setup stays on Deploy, check the production alias, system variables and whether another project deployed the same revision. [Operator guide](https://github.com/shady-labs/downbad-infra/blob/master/docs/github-import.md#vercel-production-detection).

## Read setup progress

Each yellow segment is a completed step. The striped segment and step label show the current stage. A stopped deployment waits for an explicit retry. For an existing endpoint, the bar shows only Check and Result. A completed check can still report downtime. Review the HTTP status or error before treating the service as healthy.

## Local verification

Run Node 24 with `npm test` and `npm run build`. With Playwright and Chrome available run `node scripts/check-github-import.ts`. Set `PLAYWRIGHT_MODULE` to the installed module path if needed. Set `GITHUB_CAPTURES` to an output directory for synthetic screenshots. This loopback exercise mocks provider and API responses. Real GitHub consent, deployment matching and a measured first result need a separate disposable live fixture.

| Simulated flow | Light | Graphite |
| --- | --- | --- |
| Repository picker | [Desktop](picker-light-1366.png) · [Mobile](picker-light-390.png) | [Desktop](picker-graphite-1366.png) · [Mobile](picker-graphite-390.png) |
| Setup progress | [Desktop](progress-light-1366.png) · [Mobile](progress-light-390.png) | [Desktop](progress-graphite-1366.png) · [Mobile](progress-graphite-390.png) |
