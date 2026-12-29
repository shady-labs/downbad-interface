# Import from GitHub

Open **[Add monitoring → Import from GitHub](https://pninefive.xyz/app#monitors?github)** in a signed-in workspace. A demo or God Mode visit cannot start authorization.

1. **Connect GitHub** with your own account. Choose **Install GitHub App**, select only the repositories you want, then return and refresh. An organization owner may need to approve. Use **Manage GitHub access** to change a grant.
2. Select **Monitor** beside a repository. Choose one service. For background jobs, use heartbeats. For internal endpoints, use private checks.
3. Confirm the suggested production URL or choose **Edit**. If several domains appear, select one or choose **Enter another URL**. If none appear, enter your permanent HTTPS URL. Review the resolved path, interval, check location and matching alerts. Use an existing monitor to preserve its history. An existing endpoint needs no code changes.
4. On supported Next.js App Router projects without a route, review the two files, select **Open setup PR** and merge in GitHub after checks. Your hosting provider deploys as usual. You can leave and choose **Resume setup** later.
5. Wait for the first result. A failed first reading means the monitor is running and the request failed. A failed deployment needs a redeploy of the same revision and **Retry after redeploy**.

## Vercel setup

Keep your current settings. For example, a suggestion of `https://shop.example.com` becomes `https://shop.example.com/api/health` for the generated route. Use a permanent domain you control. Preview and build links are unsuitable.

## Where the URL comes from

For one service, pninefive checks GitHub’s **About → Website** and a successful production deployment for the current commit. It also checks the service’s own `package.json` for `homepage` or `pninefive.productionUrl`. With several services, only service-specific hints apply. A repository website can point to a marketing site, so check the full URL before continuing. No Vercel access is needed.

## After you merge

The new route includes a public setup marker. pninefive compares it with the approved change on the live URL and checks commit and deployment details when available. With no provider metadata, the marker identifies the reviewed route only. If your proxy strips response headers, confirm the release yourself before choosing **Verify live endpoint**. A different marker or a failed deployment blocks activation. [Operator guide](https://github.com/shady-labs/downbad-infra/blob/master/docs/github-import.md#vercel-production-detection).

**Cancel setup** stops one pending job. **Disconnect GitHub** stops your pending imports in this workspace. Remove repository grants in GitHub separately. Existing PRs and monitors stay in place. Keep OAuth codes and secrets out of logs, screenshots and chat.

## Read setup progress

The striped segment marks the active step. It stays still with reduced motion. Yellow segments show confirmed steps. No refresh is needed.

While **Checking endpoint** is visible, the dashboard looks for the first result every five seconds. This leaves the monitor’s check interval unchanged. Switching tabs pauses these requests. Returning checks immediately. Brief connection failures retry automatically. If updates pause for a rate limit, wait before choosing **Resume updates**.

A stopped deployment waits for an explicit retry. For an existing endpoint, the bar shows only Check and Result. A completed check can still report downtime. Review the HTTP status or error before treating the service as healthy.

## Local verification

Run Node 24 with `npm test` and `npm run build`. With Playwright and Chrome available run `node scripts/check-github-import.ts`. Set `PLAYWRIGHT_MODULE` to the installed module path if needed. Set `GITHUB_CAPTURES` to an output directory for synthetic screenshots. This loopback exercise mocks provider and API responses. Real GitHub consent, deployment matching and a measured first result need a separate disposable live fixture.

| Simulated flow | Light | Graphite |
| --- | --- | --- |
| Repository picker | [Desktop](picker-light-1366.png) · [Mobile](picker-light-390.png) | [Desktop](picker-graphite-1366.png) · [Mobile](picker-graphite-390.png) |
| Production URL | [Desktop](target-light-1366.png) · [Mobile](target-light-390.png) | [Desktop](target-graphite-1366.png) · [Mobile](target-graphite-390.png) |
| Setup progress | [Desktop](progress-light-1366.png) · [Mobile](progress-light-390.png) | [Desktop](progress-graphite-1366.png) · [Mobile](progress-graphite-390.png) |
