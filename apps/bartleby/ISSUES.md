# Bartleby Issues (Directory Layout)

Last updated: February 21, 2026

Issue definitions now live in per-issue files under:

- `apps/bartleby/issues/Open/`
- `apps/bartleby/issues/Closed/`

Each issue file should start with a canonical heading:

`# ISSUE-###: Title`

The GitHub sync script reads both folders:

- `scripts/sync_issues.sh`

Behavior:

- Files in `apps/bartleby/issues/Open/` sync as open GitHub issues.
- Files in `apps/bartleby/issues/Closed/` sync as closed GitHub issues.
- Issues are deduplicated by `Sync-ID: ISSUE-###` marker in issue body.
