#!/usr/bin/env bash
# Compare full trees. A missing base or diff error must never hide a release.
set -eu
base=${1:?expected base SHA}
head=${2:-HEAD}
if git diff --quiet --no-renames --ignore-submodules=none "$base" "$head" -- . \
    ':(top,exclude,glob)*.md' ':(top,exclude,glob)docs/**/*.md' \
    ':(top,exclude,glob)ai/**/*.md' \
    ':(top,exclude,glob)tests/**'; then
  echo skip
else
  echo deploy
fi
