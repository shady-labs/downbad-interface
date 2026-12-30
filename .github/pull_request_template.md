## What changed and why?

Link the issue if there is one. Include steps to reproduce the old behavior.

## Flow and ownership

Show the entry → state/controller → model or I/O → view path for the changed
behavior. Name each state owner. Link the current file/folder justifications in
ai/README.md; explain why an existing owner cannot contain each addition. Apply
the same requirements to minor and major changes.

## Parallel work

<!-- Keep this section current on each push. Edit in place. Use public-safe details only. -->

- Scope and linked issue or companion PRs —
- Current result and checks still pending —
- Blockers, decisions and merge order —
- Next step and owner —

- [ ] Updated ai/README.md, README.md and Unreleased notes where relevant.
      Linked any roadmap decision.

## Deployment impact

Which files affect production? Include related docs and tests here. Before any
manual retry, run `bash scripts/release/check-production.sh` from current master
and check for an existing deployment.

## How did you verify it?

List the tests you ran. For UI changes, include Light and Graphite screenshots
with sample data.

`npm run check` must pass for the reviewed commit. Keep any safe captures
outside Git. Record a short explanation when a check is inapplicable; do not
silently skip a failing architecture or build gate.

## Release considerations

Mention migrations, compatibility, rollback and any change to credentials or
workspace access. Write “None” if this doesn't apply.
