# User preferences

- Garrett uses Git Bash. Default user-facing terminal instructions to Git Bash syntax, including `/c/Users/...` paths and `npm` commands. Do not default to PowerShell or `npm.cmd` unless explicitly requested.

- Never infer campaign requirements from faction/alliance eligibility, usefulness, or a planning priority. Only verified mandatory characters may be called required. Optional helpers must be explicitly selected/planned and labeled as helpers; unverified completion is not proof a campaign is unfinished. Calgar and Azrael are not mandatory campaign characters.

- Apply game-rule corrections across the entire game character catalog, not just the current owned roster or named examples. Check every character and relevant campaign/mode, cover different user roster subsets, and include regressions that automatically cover newly added catalog entries. Named examples are regression cases, never an exception list.

## Working with Garrett

- Start from the player's intended outcome. A page name, screenshot, bug example, or rough description is enough to begin. Trace the behavior through the normal entry point and check neighboring views that share the same rule.
- Make routine, reversible decisions within scope. Ask a focused question when a decision would materially change what the player can do, when evidence conflicts, or when access or authorization blocks progress. State meaningful assumptions in the handoff.
- For broad cleanup, prioritize incorrect recommendations, confusing next actions, and duplicated rules that can drift. Reuse the existing domain calculation and shared UI when they fit. Keep each change small enough to review.
- Record established product and UX decisions in [Interface design](docs/interface-design.md) or its linked page guide. Update obsolete instructions in the same change. Use the [Development playbook](DEVELOPMENT_PLAYBOOK.md) for verification and troubleshooting, and [TODO](TODO.md) for deferred work.
- Exercise a user-facing change through its actual interaction. Check the affected default, empty or unknown states where relevant, and a narrow viewport for layout changes. Use synthetic fixtures for tests and demos. Keep account exports, credentials, and personal reports out of commits and diagnostic output.
- Own the handoff. Report the visible result, checks that ran, and whether it merged. Distinguish a verified merge from a deployment or account refresh.

# Code changes

For any user-facing page or component, follow [Interface design](docs/interface-design.md).

Follow this workflow for intentional code changes:

1. Identify the affected code and tests. Preserve unrelated work and keep the change focused.
2. Run the relevant tests and type checks. Fix failures caused by the change and rerun the checks.
3. Review and commit the intended files, push a feature branch, and open or update its pull request against `main`.
4. Verify CI for the pushed commit. If the user has authorized merging, resolve any in-scope blockers, merge through GitHub, and confirm the pull request was merged into `main`.
5. Report the tests run, the pull request, and the verified merge status. If a step is blocked, state what remains and why.

## Autonomous PR workflow

- Garrett authorizes merging requested code changes once the pull request is green, reviewable, and has no unresolved in-scope blockers. Do not ask for a separate merge confirmation; merge through GitHub and verify the result.
- Complete routine commands, tests, branch creation, commits, pushes, and pull request creation or updates without asking for per-command approval.
- If CI fails, investigate and fix failures caused by the change, then rerun the checks before merging. Ask only when requirements are materially ambiguous, an out-of-scope destructive action is needed, or a genuine blocker prevents safe completion.
