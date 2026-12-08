---
name: release-ambire
description: >
  Runs Ambire releases in ambire-app and ambire-common from the live release wiki, hands-off
  between gates: production hotfixes, warmfixes to Ambire Next, cutting from v2, the weekly bumps,
  publishing, and release status. Use when the user says "make the hotfix", "warmfix", "open hotfix
  PRs", "cut from v2", "how are we looking", "continue the release", or invokes /release-ambire.
---

# Release Ambire

The user starts a release with one line, like "make the hotfix". From there, you find the case from the live state, do all reversible work yourself, watch every run, and stop only at gates. The user never has to push you to the next step or ask what is next.

The ambire-app wiki owns the release process: where a fix goes, the hotfix and warmfix steps, the green rule, the hotfix merge order, what each action starts, the store and OTA steps, and the announcements. This skill adds how you run it: the gates, the formats, the state file, the run watching and the commands. When the wiki and this file disagree, follow the wiki and tell the user.

## Gates

A gate is an action that leaves this machine or is hard to undo:

- pushing to any shared branch (`release/*`, `v2`, `main`)
- opening, merging or retargeting a PR, and opening an issue
- creating a tag or a GitHub release, and editing a published release
- running a workflow
- flipping a release to "latest"

Everything else runs without approval: fetching and reading, local branches, merges, commits and bumps, changelog drafts, watching runs, reading logs and scratch files.

Group the gates that follow each other into a **batch**. Before a batch, show a numbered list with, for each step, the exact command, what it changes and what it starts (the wiki's "What each action starts" table). One "go" covers the whole batch. Make each batch as large as the plan allows, up to the next wait: a CI run, a store review or a user decision.

Inside a batch, stop and report when the live state leaves the plan: a conflict outside the wiki's rules, a red check, an unexpected diff or a missing run.

The user may run a gate themselves ("I merged them"). Read the live state and continue from there.

## Wiki

Clone the wiki fresh at the start of every run. It is private, so only git over SSH can read it:

```
W=~/.cache/claude-scratch/release-ambire-wiki
rm -rf $W && git clone -q --depth 1 git@github.com:AmbireTech/ambire-app.wiki.git $W
```

If the clone fails, stop and tell the user. Each page is `<Title-with-dashes>.md` in the clone. Read `Home.md`, then every page in its "Release:" list. The ambire-common wiki has no release pages.

## Steps

1. **Wiki.** Clone and read the release pages. Done when you can name every step of the case with its page and section.
2. **State file.** When `~/.cache/claude-scratch/release-ambire-<first version of the run>/state.md` exists, read it, run step 3, and continue from its next batch.
3. **Live state.** In both repos:
   - Fetch, and read the versions on `main`, `v2` and every open `release/*`.
   - Read the latest release and the pre-releases, the open release PRs and the CI on each.
   - Find every hotfix candidate PR (the `hotfix` label, a `hotfix/` branch, or "hotfix" in the title), drafts and `on hold` included. Place each one: in the release branch, open against it, open against another base, or skipped.

   Done when the case from the wiki's "Where the fix goes" table is known, and every candidate and every check has a state. For a status request ("how are we looking", "what's in the hotfix"), stop here and report: candidates by place, CI, and what we wait for. When the user asks for a list, give the hotfix list from the template below.
4. **Plan.** Write the state file from the template. Then show:
   - the case and why,
   - whether ambire-common needs a new release (the check in the wiki's Warmfix steps), and the result either way,
   - whether OTA runs: skip it when the release changes nothing that runs on mobile,
   - the candidates grouped by repo (title, number, link, place), skipped ones included,
   - the whole flow as numbered steps, with gates grouped into batches,
   - open questions.

   Wait for the first "go".
5. **Run.** Execute batch by batch.
   - Before each step that changes a branch, bring the local branch up to date with its remote (see Working rules).
   - Before each tag or release, check the CI on the commit you tag and post the status in the chat (see Working rules).
   - After each step, update the state file.
   - After every push, tag, release or merge, start the watcher on the runs it started. Report each run as it finishes, and name the runs still pending in every report.
   - End every report with the next batch or the next manual step.
6. **After the merge into `main`.** Check every workflow run on `main`. For a red one, compare it with its past runs on `main` to tell a new failure from an old one. Offer an issue for an old one (`/to-issue`).
7. **Hand-over.**
   - List the manual steps from the wiki: store submissions, Stallion, CWS Publish after approval, the flip to "latest" and the draft in `AmbireTech/extension`.
   - When production and Next OTAs ship together, quote the promote order from the wiki's "Hotfix while Ambire Next is running" in the message that hands Stallion to the user, every time.
   - Draft the announcements from the wiki's "Announce" section.
   - Remove the scratch folders this run made.

## Working rules

- **Worktree.** Work in this worktree when both repos are clean, on whatever branch they are. Switch each repo to the branch the step needs, and stage only the files the step changes. When there are uncommitted changes, stop and ask: other agents may work in the same repo.
- **Formats.** Copy the commit messages, release titles, and PR titles, bodies and labels from the last 2 releases of the same type (hotfix or weekly) in each repo. Open the ambire-common PR first, so the app PR can link to it. Open PRs ready for review and assigned to `@me`.
- **Up to date with the remote.** Before you branch from, merge into, commit to, tag or push a branch, fetch and compare the local branch with its remote, in both repos. Fast-forward a branch that is only behind. Stop and report a branch that is ahead with commits you did not make, or that has diverged.
- **Green before a tag.** Before you create a tag or a release, check that the release PR's head is the commit you tag, and read its checks. For the app, read the ambire-common release PR's checks too. Post the status in the chat as one line per PR: the PR, the commit, and the count of passed, failed and pending checks, with the name and link of each failed or pending one. Create the tag only when every check is green, or when the wiki's green rule lets the commit keep the last green result. When a check is red or pending, stop and report.
- **Flake or real.** A flake is a network or timeout error outside the change (`fetch failed`, `ProviderError`, a live swap route timing out), or a failure on a commit that is green on another branch. Offer to re-run only the failed jobs. Treat anything else as real: stop and report the failing test with your reading.
- **Changelogs.** For a hotfix or a warmfix, write the changelog yourself with `/changelogger`. For a weekly release, a subagent runs `/changelogger`. Show the text inside the release batch. After creating the release, read the published body back and check the blank line before `**Full Changelog**`.

## Commands

Run every loop over run IDs in `bash -c`: zsh does not split an unquoted variable into words.

**Bring a branch up to date** (in the app repo, and with `-C src/ambire-common` in common). The first line shows `[behind n]`, `[ahead n]` or both:

```
git fetch -q origin && git switch <branch> && git status -sb | head -1
git merge --ff-only origin/<branch>
```

**Check the CI before a tag.** The PR head must match the local and the remote head of the release branch:

```
gh pr view <n> -R AmbireTech/<repo> --json headRefOid --jq .headRefOid
git rev-parse <branch> origin/<branch>
gh pr checks <n> -R AmbireTech/<repo> --json name,bucket,link --jq 'group_by(.bucket)[] | "\(.[0].bucket): \(length)"'
gh pr checks <n> -R AmbireTech/<repo> --json name,bucket,link --jq '.[] | select(.bucket != "pass" and .bucket != "skipping") | "\(.bucket) · \(.name) \(.link)"'
```

**Watch the runs a ref started** (background). Right after a tag or release, the runs need up to a minute to appear:

```
bash -c 'R=AmbireTech/ambire-app; REF=<branch or tag>
for i in $(seq 1 20); do mapfile -t ids < <(gh run list -R $R --branch "$REF" --limit 15 --json databaseId,status --jq ".[] | select(.status!=\"completed\") | .databaseId"); [ ${#ids[@]} -gt 0 ] && break; sleep 15; done
echo "watching: ${ids[*]}"
for id in "${ids[@]}"; do (gh run watch $id -R $R --interval 60 >/dev/null 2>&1; gh run view $id -R $R --json workflowName,headBranch,conclusion,url --jq "\"\(.headBranch) · \(.workflowName): \(.conclusion) \(.url)\"") & done; wait'
```

**Read a red E2E run.** It shows the Playwright summary with the failed and flaky test names:

```
gh run view <id> -R AmbireTech/ambire-app --log-failed | sed -E 's/\x1b\[[0-9;]*m//g; s/^[^\t]*\t[^\t]*\t[^ ]+ //' | grep -A8 -E '^\s+[0-9]+ failed'
```

**Check the Ambire Next submit** after a release build. It prints the store version and "submitted" or "Skipped":

```
gh run view <id> -R AmbireTech/ambire-app --log | grep -F 'Submit Ambire Next' | grep -vF '[36;1m' | sed -E 's/^[^\t]*\t[^\t]*\t[^ ]+ //' | grep -E 'Ambire Next v|Skipped|Highest version'
```

**Create a release** after checking that the branch head is the commit you expect:

```
gh release create <tag> -R AmbireTech/<repo> --target <release branch> --title "<title>" --prerelease --notes-file <file>
git fetch -q --tags origin && git rev-parse '<tag>^{commit}'
gh release view <tag> -R AmbireTech/<repo> --json body --jq .body | tail -3
```

**Run OTA** from a tag:

```
gh workflow run publish-ota-ios.yml -R AmbireTech/ambire-app --ref <tag>
gh workflow run publish-ota-android.yml -R AmbireTech/ambire-app --ref <tag>
```

**Merge a release PR** and **flip to "latest"**:

```
gh pr merge <n> -R AmbireTech/<repo> --merge
gh release edit <tag> -R AmbireTech/<repo> --prerelease=false --latest
```

## Templates

**State file**, with the changelogs next to it:

```markdown
# Release <versions>: state
Case: <n>, <why>
Updated: <date time>

## Decisions
- <decision>: <who>, <why>

## Done
- <step>: <link or sha>

## Runs
- <workflow> <run id>: <status>

## Next batch
1. <command>: <what it changes>, <what it starts>

## Manual steps left
- <step>
```

**Hotfix list**, for a status request. Slack renders `[text](url)` links when "Format messages with markup" is on:

```
*Hotfix [vX.Y.Z](<release or branch url>)* (goes live <when>)

*App* (`release/vX.Y.Z`)
• <what changes for users> [#n](<pr url>)

*Common* (`release/vA.B.C`)
• <what changes for users> [#n](<pr url>)

*Skipped*
• <title> [#n](<pr url>): <draft / on hold / reason>
```
