#!/usr/bin/env bash
# Read-only. Never issue a second deployment while checking the first.
set -euo pipefail
project=cockblock
master=$(git ls-remote --exit-code origin refs/heads/master | cut -f1)
[[ $(git rev-parse HEAD) == "$master" ]] || { echo 'Check out current master first.' >&2; exit 1; }
api() { vercel api "$1" --scope team-shady; }
info=$(api "/v9/projects/$project")
id=$(jq -er 'select(.link.org=="shady-labs" and .link.repo=="downbad-interface" and .link.productionBranch=="master") | .id' <<<"$info")
live=$(jq -er '.targets.production.meta | (.githubCommitSha // .gitCommitSha) | select(test("^[0-9a-f]{40}$"))' <<<"$info")
echo "Live $live · master $master"
pending=$(api "/v6/deployments?projectId=$id&target=production&state=QUEUED,INITIALIZING,BUILDING" | jq -er '.deployments | arrays | length')
if (( pending )); then
  echo 'Production work in progress. Wait and check again.'
elif [[ "$live" == "$master" ]]; then
  echo 'Already live. Skip redeployment.'
elif ! git merge-base --is-ancestor "$live" HEAD; then
  echo 'Cannot establish deployment history. Fetch history and investigate before retrying.' >&2
  exit 1
elif [[ $(bash .github/deployment.sh "$live") == skip ]]; then
  echo 'No runtime changes since production. Skip redeployment.'
else
  echo 'Runtime changes pending. Check GitHub CI, deployment status and quota before a single authorized retry.'
fi
