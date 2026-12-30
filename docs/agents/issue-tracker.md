# Issue tracker

Follow an established tracker first. For an original on GitHub, verify the intended owner, default branch, published commit and enabled Issues before recommending GitHub Issues. Check `gh repo view OWNER/REPO --json id,nameWithOwner,defaultBranchRef,isFork,isArchived,hasIssuesEnabled` and confirm the default branch tip with `gh api repos/OWNER/REPO/commits/HEAD --jq .sha`. Stop remote writes on a mismatch, inaccessible target or archive. A remote URL alone is insufficient.

For a contribution fork follow upstream conventions and consult upstream issues. Leave fork settings, labels and tracked files alone. Ask before publishing upstream. Revisit the tracker only for an explicit maintenance takeover.

## Choose a destination

When splitting work into tickets, show the destination and reason for each item alongside its dependencies. Use the same decision for specs, comments, attachments and PR handoffs.

- **Local.** Start in `.scratch/<feature>/` before tracker setup. Keep personal, machine-specific, private, unrelated or uncertain work there even after launch.
- **Project tracker.** Prefer GitHub Issues for a verified original with Issues enabled and no other established tracker. Describe reproducible project behaviour without private context.
- **Mixed.** Propose a self-contained repository issue and a local note for private details. For example, file a portable export bug separately from a machine repair. Keep private dependencies and the link to the approved issue in the local note only.

## Local Markdown

Before Git exists, keep tickets out of project deliverables. As soon as Git is initialised, protect scratch before staging anything. Repeat in each clone regardless of tracker. From the Git root, find the local exclude file with `git rev-parse --path-format=absolute --git-path info/exclude`. Add `/.scratch/` there once, preserving existing exclusions. Linked worktrees share this file. Require `git ls-files -- ':(icase,literal).scratch'` to be empty and `git check-ignore -v .scratch/probe` to show effective protection before writing. Stop on tracked content, linked destinations or conflicting rules.

Keep personal paths out of shared `.gitignore`. Use a narrow local exclusion for an individual report outside scratch. Keep project docs, examples and decisions visible. Ignored files have no Git backup. Keep secrets out of tickets and reports.

Use `.scratch/<feature>/spec.md` and one `issues/NN-slug.md` per ticket starting at 01. Record Status, acceptance examples, checks and blockers. Append discussion under `## Comments`. Read tickets by path or number.

For Wayfinder, keep `map.md` beside the spec. Record Type and Blocked by on each ticket. Claim the first unblocked open ticket before work. Append the answer, mark it resolved and link the decision in the map.

## First push

For maintained originals, repeat the tracker and local exclusion checks after the first push. Recommend migrating eligible open tickets. Check for existing issues and PRs first. Review each destination and the exact sanitised text, including links. Publish only the approved items after rechecking the target and record links locally to prevent duplicates. A push, a missing reply or approval for local tickets grants no permission to publish. If the target changes or Issues is unavailable, keep the work local.

Preview, apply approved changes and read back the repository baseline with the portable github-repo-baseline skill. Create missing triage labels without duplicating aliases. Keep required checks tied to observed PR evidence. Use hosted workers for public contributions and isolated private workers only for trusted private jobs.

Inspect existing Trunk settings first. Initialize where absent, review selected tools, run `trunk check --all` and resolve findings before the next push. Commit configuration and fixes together. Report blocked checks and route managed fixes upstream. Never silence checks just to get green.

## GitHub work items

**PRs as a request surface: no.**

Verify the owner and repository with `gh repo view`. Target it explicitly with `-R OWNER/REPO`. Use `gh issue` to list, view, create, edit, comment and close with a reason. Use native sub-issues and dependencies when available, otherwise use Part of and Blocked by links.

For Wayfinder, use a map issue and typed child issues. Claim the first unblocked, unassigned child. Comment with the answer, close the child and link the decision in the map.

When GitHub Issues is the selected tracker, check existing issues, linked PRs and assigned work before opening anything.

Describe the outcome, exclusions, observable acceptance examples, validation method and dependencies. Split larger work into independently testable changes. Link blockers explicitly. Attach a regression example to bug reports. Keep private diagnostics and undisclosed vulnerabilities out of public issues.

## Finish a handoff

Agree on the owner, scope, checks and stopping point before delegating. Check existing branches, linked worktrees and PRs for equivalent work. Preserve unrelated changes. Verify the staged diff and commit only the intended files on a named branch.

- For local-only work, verify the commit and record its branch and tests. Keep personal settings outside Git and verify them locally.
- For an authorised remote, push the focused branch and open or update its PR. Confirm the target, tested head and checks. Verify merge and deployment separately when requested.
- Respect explicit holds and check push side effects first. If the work is still local or blocked, record the owner, current evidence and retry condition. Never publish scratch material.

The coordinating maintainer verifies the result and updates one tracker entry. A working diff alone remains unfinished. Link equivalent fixes instead of duplicating them.

## Public launch

Start README.md with one centered image. Use a 640 × 320 pixel banner or the project logo (normally 128 pixels wide). Keep established animated logos. Set only the width so the image scales down on narrow screens. Follow with the project title, useful labels or badges, a brief introduction, quick start and usage. Move development details to DEVELOPERS.md.

Prefer an original `assets/icon.svg`. Derive the site favicon and a transparent 200 by 200 `assets/icon-200x200.png` for GitHub Apps. Save the 1280 × 640 social card as `assets/social-preview.jpg` under 1 MB, aiming for 500 KB or less. Reuse it for the banner unless the README has distinct artwork in `assets/readme-banner.jpg`. Check rendering, dimensions and working links. Verify the uploaded preview and App branding separately. Skip broken placeholders and record exceptions.
