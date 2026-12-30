#!/usr/bin/env bash
set -euo pipefail
check="$PWD/scripts/release/check-production.sh"
script="$PWD/.github/deployment.sh"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cd "$tmp"
git init -q -b master
git config user.email test@example.invalid
git config user.name fixture
commit() { git add -A && git commit --no-gpg-sign -qm fixture; }
expect() {
  actual=$(bash "$script" "$2")
  [[ $actual == "$1" ]] || { echo "Expected $1, got $actual" >&2; exit 1; }
}
mkdir -p docs/review ai src tests internal
echo a > src/main
commit
base=$(git rev-parse HEAD)
echo b > README.md
echo c > docs/review/plan.md
echo d > tests/example.test.ts
echo rules > ai/README.md
commit
expect skip "$base"
expect deploy 0000000000000000000000000000000000000000 2>/dev/null
echo e > src/main
echo f > HANDOFF.md
commit
expect deploy HEAD^
echo g > CHANGELOG.md
commit
expect skip HEAD^
expect deploy "$base"
git mv src/main docs/old.md
commit
expect deploy HEAD^
git mv docs/old.md src/new
commit
expect deploy HEAD^
for path in vercel.json package-lock.json 'src/readme.md' 'unknown file'; do
  echo change > "$path"
  commit
  expect deploy HEAD^
done
echo "Production filter passed"
# Check the operator guard without a network, token or production project.
mkdir -p .github
cp "$script" .github/deployment.sh
git remote add origin "$tmp"
git update-ref refs/heads/master HEAD
cat > vercel <<'MOCK'
#!/usr/bin/env bash
case "$2" in
  /v9/*) printf '{"id":"test","link":{"org":"shady-labs","repo":"downbad-interface","productionBranch":"master"},"targets":{"production":{"meta":{"githubCommitSha":"%s"}}}}\n' "$LIVE" ;;
  /v6/*) echo "{\"deployments\":[$BUSY]}" ;;
  *) exit 2 ;;
esac
MOCK
chmod +x vercel
guard() {
  result=$(PATH="$tmp:$PATH" LIVE="$1" BUSY="$2" bash "$check")
  [[ $result == *"$3"* ]] || { echo "$result" >&2; exit 1; }
}
guard "$(git rev-parse HEAD)" '' 'Already live'
guard "$base" '{}' 'work in progress'
guard "$base" '' 'Runtime changes pending'
last=$(git rev-parse HEAD)
echo update >> README.md
git add README.md
git commit --no-gpg-sign -qm docs
git update-ref refs/heads/master HEAD
guard "$last" '' 'No runtime changes'
echo 'Production preflight passed'
