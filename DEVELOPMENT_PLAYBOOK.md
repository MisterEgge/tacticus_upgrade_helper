# Development Playbook

Practical guidance for working on Tacticus Upgrade Helper. [AGENTS.md](AGENTS.md) holds Garrett's standing instructions and merge policy. [Interface design](docs/interface-design.md) holds current product and interaction decisions. Dated reviews are useful for context and investigation.

## What to tell the assistant

A short description in your own words is enough. The most useful details are the screen or mode, what happened or took too many steps, and what you want to see or do instead. An example character, screenshot, or edge case helps when the rule is hard to describe. For mode-specific rules, name the mode, such as regular campaign versus Campaign Event.

- **Fix a result.** “In Equipment → Specific Character, a lower-level swap is green even though there's a higher-level donor with no priority. Fix the recommendation and keep the other options visible.”
- **Improve a workflow.** “On the Raid page, I want to know what upgrade to do before the next battle. Put the next action first and tuck the research away.”
- **Review an area.** “Go through the resource planners for repeated calculations or confusing totals. Fix the highest-impact overlap and tell me what is still worth tackling.”

Mention constraints you care about, such as “review only,” “keep the current default,” or “stop before deployment.” The assistant handles tracing the code, reuse, testing, docs, and the approved GitHub workflow from the repo instructions.

## Autonomous delivery loop

1. Confirm the requested outcome and inspect the affected entry points, current branch, and working changes.
2. Create a small branch from the approved baseline. Never edit `main` directly.
3. Implement one coherent change.
4. Test, typecheck, build, and exercise the affected behavior.
5. Fix every failure found within scope.
6. Commit the working milestone and merge according to the project's explicit merge policy.
7. Verify the approved baseline and finish the requested scope.

Do not stop at a plan, partial implementation, or passing unit test. A change is complete only after the validation gate and merge policy are satisfied.

Do not ask for routine approval. Ask only when blocked by missing access, an irreversible action, a material product decision, conflicting evidence, or a scope expansion that cannot be reasonably inferred.

## Evidence and data integrity

- Never invent data. Treat user data, screenshots, live APIs, historical snapshots, and community research as distinct evidence classes.
- Preserve stable IDs when they exist. Do not substitute a guessed display-name match.
- Do not infer precise facts from ambiguous icons, visual ordering, or incomplete sources.
- When evidence is insufficient, show `UNKNOWN`, `RESEARCHING`, or manual review. Explain the uncertainty rather than fabricating a recommendation.
- Keep live state, historical observations, research guidance, and derived recommendations visibly separate.
- Keep source, confidence, and limitations with recommendations where practical.
- Raid action guides must distinguish checked ability mechanics, suggested rotations and replay-transcribed tile sequences. Boss attack counters are not hit counters. Keep active-resolution order, cooldowns, aura/target adjacency, immune bosses, prime effects and missing selected buffers explicit. Do not assign absent characters' actives to substitutes, guarantee boss AI bait, or claim exact hex placement from replay metadata alone.
- Audit boss-selector coverage against the current Guild Raid catalog when adding guides; a guide cannot help if its boss is absent from the selector. Exercise selection, owned substitutions, faction bans, machine choice and saved routes. Rogal Dorn's firing lane must be checked before generic formation movement; clearing it requires crit-scoring attacks, not a guaranteed single crit.

## Architecture and implementation

- Build and test the model before polishing the display.
- Put reusable business rules in small, pure, strongly typed domain functions.
- Separate ingestion, normalization, analysis, recommendation, and presentation.
- Centralize shared mappings and terminology. Do not duplicate rank arrays, status definitions, or parsing rules across pages.
- Add deterministic regression coverage where existing tests would miss the failure. Check shared rules from the affected entry points and include previously saved state when the change can affect it.
- Reproduce slow interactions with a representative roster before optimizing. Compare against the baseline and verify the resulting recommendations and selections still match the intended rules.
- Never use a default value that looks verified when data is actually missing.

## Product and UI rules

- Owner copy preference: show the next action, costs and clean progression badges first. Do not repeat a target already shown by the upgrade badges, a level already shown in its row, or totals already shown nearby. Put methodology, allocation bookkeeping and source explanations in existing closed details. Use plain player language; retain missing-data labels, investment confidence and real upgrade blockers.

- Confirm whether a list is an assignment, a set of alternatives, a ranked queue, or historical reference before imposing uniqueness, limits, or ordering.
- Do not turn an example into a universal rule. Identify the underlying goal.
- Keep views focused on decisions and next actions; remove filler that does not help the user act.
- Inspect existing pages before adding UI. Reuse established layouts, wording, controls, spacing, and interaction patterns.
- Reuse approved visual language: if Campaigns uses a chevron collapsible control, another expandable section should use the same treatment rather than inventing a text button.
- Match structure to task: vertical lists for expandable sequences, tables for comparable rows, cards for independent summaries.
- Keep summaries visible when details collapse. Make controls local to the item they affect.
- Make collapsible sections a consistent pattern across every page. Preserve independent section/character expansion state, keep action summaries visible, and do not nest character links inside toggle buttons.
- Show a concrete next equipment action for every character: a uniquely allocated inventory replacement, an eligible shop route with item/price/rotation, a level goal with resource eligibility unverified, or an explicit missing-target/source status. Do not promise one inventory copy to multiple slots or imply catalog stock is available now.
- Equipment must show confirmed equip-now actions with the character and item directly, before planning filters. A count without the named action is insufficient. Keep inventory alternatives distinct from allocated copies; a shared copy cannot be promised to multiple characters.
- Default Equipment to saved account priorities. Use the selected main Raid lineup and saved active War teams for their relevant scopes. Respect defense reserves, independent offense selection, and slot gear caps. Keep the full-roster scope available.
- Choose defensive item types from verified stats and faction/unit restrictions. Names such as pauldron or greaves do not establish health/armor stats. Respect the user's Gravis exception and keep missing compatibility evidence explicit.
- Badge summaries should show owned, goal cost and shortfall. Put useful XP/rarity gating beside each character as a concrete next step; do not add aggregate eligibility columns that fail to identify an action.
- Character ability actions use the same practical first stop as Badge Budget, preserve planning/provisional confidence, and keep higher investment optional. Check the next level against shared XP/rarity caps and exported alliance badges. Missing stock is unknown; badge coverage does not prove coin affordability or reserve stock for multiple choices. Show combined demand for both abilities and keep stale report guidance behind a labelled reference.
- Keep equipment overviews compact: omit internal slot numbers and long future-recipient lists. Show shop opportunities as character, upgrade item, shop, rotation and price. Preserve pool versus exact-item distinctions, unknown access, and unknown schedules; catalog availability does not confirm current stock. Put transfer references and audits behind details.
- Preserve responsive behavior and use accessible controls (`button`, `label`, `aria-expanded`, useful names for icon buttons).
- Browser-exercise meaningful UI changes. A production build does not prove an interaction works.

### Team planners: source fidelity and usable assignments

- A partial team pattern (for example, a three-character core plus separate flex usage) is not an observed five-character team. When explicitly asked to assemble teams from cores, use only source-listed flex characters and label the resulting five as assembled. Core win rate must not be presented as the assembled team's measured win rate.
- Keep three-person core evidence and exact five-person lineup evidence separate. Cross-reference them before recommending a finished team; show the matched five-person record, its observed use count, and its win/defense result.
- Rank finished teams from the full-lineup record, not from faction identity or the core's popularity alone. If the recorded five is weak, use a better supported recorded lineup—or label the core as needing more evidence.
- When the product goal is to field multiple teams, enforce the real constraint: each selected lineup must be distinct and no character may appear in more than one active team. A duplicate warning is not an acceptable substitute for preventing invalid selections.
- Defense and offense are independent plans with separate source catalogues, assignments, and saved selections. A defense correction must never replace offense team composition or copy defense teams into offense.
- For the defense list, aim for ten teams of five owned characters, with fifty distinct characters across the entire list, including reserves. Walk cores in observed win-rate order, skip unavailable or already consumed cores, and use source-listed flex ranked by usage. Protect later available cores when selecting flex so early picks do not unnecessarily prevent completing the list. Skip a core when fewer than two eligible flex characters remain; never invent replacements.
- The five active defense slots and five reserves are positions in one unique ten-team list. Swapping into an active slot swaps whole teams and retains all fifty unique members. Never rebuild the other teams from overlapping alternatives.
- If the source and owned roster cannot produce the requested count, report the actual count and limitation. Do not fill out the count with duplicated, unowned, or unsupported characters.
- Do not display unowned characters as active upgrade work. If a source lineup cannot be fielded from the account roster, exclude it from the current assignment and keep it only as a clearly labelled future/reference record.
- Treat a user correction about a source or lineup as a data-model problem first. Re-read the supplied source, repair the extraction/selection rule, add a regression test, and only then adjust the UI.
- Source-name variants may be normalized only with stable-ID evidence (for example, a source portrait/internal ID matching the catalog ID). Store that proof in an alias table, test every mapping, and report unresolved names instead of guessing.
- Retain exact source rows in the underlying catalogue. The user's current planner shows buildable teams only. Selection swaps positions explicitly; it must not silently reflow other team compositions or make the selector unusable.

## Git and merge discipline

- Follow the [repository workflow](AGENTS.md#autonomous-pr-workflow) for publishing, merging, and verifying the local baseline.
- Start with `git status`, current branch, and recent history.
- Preserve unrelated user changes. Never reset, force-push, delete, or overwrite broad targets to simplify work.
- Use a new small branch for each task: `feature/...`, `fix/...`, or `docs/...`.
- Stage only task-related files and commit an outcome-focused message.
- Never claim a merge succeeded until the remote update succeeds.
- Follow the explicit merge policy set by the owner:
  - Per-change authorization: do not merge until asked.
  - Continuous merge authorization: merge every tested coherent change, verify the baseline, then continue.

## Validation gate

Use these checks for app behavior changes and run the checks that match the affected surface:

```bash
npm run typecheck
npm test
npm run build
npm run test:smoke
git diff --check
```

Also run focused validation where relevant: browser/route checks for UI interactions, tests for new domain logic and parsing, validation of displayed source data, and a final `git status --short` for unrelated changes.

For documentation-only changes, check the diff and touched links. Verify any described command, route, or product behavior against the repo. Follow the normal GitHub checks for the PR.

When a check fails, identify the failing step and whether it reproduces on the baseline. Fix failures within scope, rerun the affected checks, and keep the PR open if required checks are still failing. Use deterministic fixtures for account-dependent behavior. Run hosted or live-data checks only when they are needed to verify the requested outcome.

## Communication

- Start work with a brief statement of the outcome being pursued.
- Give concise updates during long work.
- Report facts: what changed, what was tested, and whether it merged.
- Surface mistakes quickly, explain the cause plainly, fix them, and add regression coverage when possible.
- Do not claim background work continues after ending a response.

## Project settings to carry forward

| Setting | Value |
| --- | --- |
| Approved baseline | `main` |
| Merge policy | [Repository PR workflow](AGENTS.md#autonomous-pr-workflow) |
| Validation commands | `npm run typecheck && npm test && npm run build && npm run test:smoke && git diff --check` |
| Data rule | Never fabricate account, source, or recommendation data; label uncertainty clearly |
| UI rule | Reuse established page patterns before creating new controls or layouts |
| Completion | Implemented, validated, committed, remote merge confirmed, and baseline ready for the next branch |

## Pre-merge checklist

- [ ] New branch; not `main`.
- [ ] The implementation matches the underlying goal, not just one example.
- [ ] All displayed facts have supporting evidence.
- [ ] Existing visual and interaction patterns were reused where applicable.
- [ ] Multi-team assignments are source-backed, fully fieldable, and contain no duplicate characters.
- [ ] Full validation passed after the final edit.
- [ ] Regression coverage exists for changed rules or fixed bugs.
- [ ] Only task-related files are staged.
- [ ] Remote merge/update succeeded.

### Keep upgrade screens concise
- Keep next upgrades, shortages, targets and material blockers visible. Put repeated methodology, source notes and target rationale in closed shared reference disclosures.
- Do not repeat roster names, sync timestamps or checkpoint actions across adjacent sections.
- Consolidate related table columns (rank and XP level); preserve all source evidence and explicit uncertainty behind accessible disclosures.
- Secondary audit pages belong under More; mode planning remains directly accessible.
- Cleanup must preserve equipment eligibility, donor protection, separate offense/defense assignments and unique defense lineups.

### Menus and panel edges
- A dropdown inside an overflow scroller will be clipped even with a high z-index. Keep navigation overflow visible and wrap its top-level entries; place related tools in Equipment, Resources and Roster groups.
- On narrow screens, anchor dropdowns to the full navigation width rather than an edge item. Support Escape, outside-click dismissal and one open menu at a time.
- Shared reference disclosures placed directly inside rounded panels need their own padding. Check all insertion contexts, not only table cells.
- Let flex/grid children shrink and long content wrap. Keep horizontal scrolling on tables, not the enclosing navigation or page.

### Equipment acquisition links
- Every stable equipment target must link to its item-specific acquisition page. Show shop, rotation, cost, pool vs exact item and access uncertainty beside character targets.
- A catalogued rarity/type pool is not guaranteed stock of a named item. Preserve that distinction when deduplicating shop summaries.
- Recheck upstream shop records before adding guessed schedules; record verified gaps and source versions.

- War gear tiers are minimum goals, never exact-tier replacement instructions. Keep useful Epic/Legendary alternatives visible and check inventory for each; do not suggest Rare armor type corrections for equipped Legendary gear. Alternatives are choices, not additive purchase requirements.

- Equipment and character detail pages must use the same shared replacement generator. Audit the entire synced roster with invariant checks; never assume a fix on one page repairs independently generated recommendations elsewhere. Character rarity limits equip eligibility, but does not force every upgrade to that rarity. War status compares capped readiness; it does not recommend replacements.

- Prefer verified higher-chance block items for general reliability, without declaring lower-chance larger blocks useless. Equip-now must compare actual item levels with the same verified booster stats in the documented three-hit block-chain scenario; it is not a universal survival guarantee. Inventory copies below that threshold need refinement first. Preserve lower-chance alternatives for manual review in Cleanout.
- Cleanout must use exact source faction/unit IDs and character equipment slots from matching source snapshots. Reserve each allocated copy at its actual level before other reserves; keep leveled surplus and unresolved data protected. Show owned and locked recipient evidence and label the selected reserve scope. Never merge different refinement levels into one salvage value or imply that a snapshot proves permanent completion.

- Campaign recommendation summaries should collapse independently, retain their title/count, and reuse the campaign chevron button with expanded state and a controlled body.

- Grouped campaign recommendations need independent collapse controls at both section and campaign level. Preserve each group’s expanded state when collapsing its parent.

- Material completion must distinguish no remaining uses from inventory covering those uses. Expand every crafting level, allocate shared stock once, and separate unowned exposure. Limit completion to a named catalog and rank ceiling; missing recipes, progress and future placeholders never prove permanent completion. Rank rows contain costs to leave that rank, so a target ceiling excludes its own row.

- Elite material audits cover all farmable materials, rather than only today's shortages. Any unlocked Elite source removes a material; missing progress is unknown, while a recorded zero is locked. Keep absent Elite sources distinct. Rank campaign opportunities only from known shortages and known access, deduplicate each material per campaign, and keep alternative campaigns' overlapping benefits separate. Expected farming savings exclude campaign-clear costs and do not prove raid eligibility.

- Raid flex alternatives are unranked unless a separate boss recommendation supplies evidence. Prefer the cited owned flex, fill only available five-character slots, and label fallback lineups as assembled. Automatic saved focus must resolve again after roster sync; explicit manual overrides persist. Upgrade checkpoints and farming links must follow the selected owned lineup, preserving documented character targets and distinguishing projected rank stages from verified boss minimums. Never let an unselected buffer or missing character block current upgrade work.

- A deployable raid plan contains five distinct owned characters plus a separately selected Machine of War. Missing source core members are unlock references, not occupied deployment slots: fill their slots with owned archetype substitutes and let equipment, orb priorities, ability guidance and farming follow the actual five. Check boss faction bans for both characters and machines. Keep machine ownership tied to stable IDs; units outside the character catalog are not automatically Machines of War. Resolve automatic character and machine choices after unlocks, preserve independent manual overrides, and label machine or character substitutions as assembled. Ad-Mech account defaults exclude Trajann per the owner's instruction, while exact external replay records retain their source composition.

- Keep tests for distinct business rules, data integrity and fixed regressions. Remove superseded duplicates and source-code spelling checks when behavior is covered. Use deterministic fixtures for account behavior; a character's current synced progress must not become a permanent test expectation. Await React unmount work before closing a test DOM or restoring browser globals to prevent cleanup races.

- Orb planning must use the exact 0–19 progression path: index 15 is Legendary star, Mythic starts at 16. Include intervening shard-only promotions and keep regular and Mythic shards separate. Reserve each alliance/rarity pool once, cap active War goals by slot, suppress low-confidence or completed campaign goals, and leave missing inventory unknown. Guild Raid funds draft-orb shop purchases; its crates no longer directly drop orbs. Forge suggestions consume only surplus after the current plan and require separate forge-badge/coin checks.
- Keep the shard-ready orb shopping queue separate from longer-term projections. Include only characters whose stock covers the entire path to their next orb spend; a shard-only promotion alone is insufficient. Allocate shared stock once within that queue, exclude unknown required shard stock, and refresh totals after sync. Forge protection uses the union of recipients across both plans, counting overlapping demand once rather than adding both totals or taking the larger pool total.
- Default orb spending to rarity ascensions; extra stars within Legendary/Mythic are optional. Character summaries must use the exact immediate step, while longer ascension paths include all intervening promotions. Reuse practical ability targets and shared equipment allocation instead of stale report summaries; put optional alternatives and source details behind disclosures.
- A missing-shard character must not enter an orb recommendation, an “Orbs needed” roster filter, or a default shared-pool reservation. Gate the full selected path before allocation, and show the shard blocker before orb shopping even when orb inventory is unknown. Future cost estimates require an explicit opt-in and must still say to collect shards first. Test the recommendation views as well as the ready queue; correctness in one list does not protect another. Group ready shopping by the shared rarity order, with independently collapsible tiers and unchanged alliance totals.
- Resource images must use stable IDs and verified source paths pinned to a commit. Match the game's layered orb rendering, retain visible names if an image fails, and label equipment type icons when exact art is absent. Artwork belongs in presentation, never in search strings or cost calculations.
- Onslaught tracks share tokens, but keep separate sectors and Eradication tiers. Wave/crate badges rotate Imperial → Chaos, Xenos → Imperial, Chaos → Xenos; honor resources follow the honoree. Rank owned character alternatives against actual goals, with known shard-ready orb shortages first. Legendary below the blue star remains an orb farmer without requiring extra-star spending; blue-star Legendary switches to Mythic shards/orbs. Sector-dependent amounts stay unknown until manually selected, collapsed sectors use III rewards, and badges/orbs require checking the in-game chance. Never mix character and machine investment targets or manufacture three candidates when fewer have an evidenced need.

- Daily sync schedules use America/Chicago calendar boundaries, not a fixed UTC offset or a 24-hour timer. Test spring/fall DST, missed-cutoff catch-up and manual refresh after cutoff. Manual and background runs share a server lock, failed fetches do not replace the last successful report, and open pages reload only after a changed sync timestamp. Disable automatic API calls in isolated smoke fixtures. Distinguish cloud report artifacts from the running app’s local files.

- Rarity shopping sections already supply upgrade context. Combine pool totals and named recipients in one table; omit repeated rarity/next-upgrade labels, standard 10-orb character costs, allocations and shard-ready proofs. Show exceptional costs and prerequisite promotions beside the affected character. Keep store/forge details behind the existing disclosure.

- Onslaught ranking follows the owner’s Legendary-growth goal. Useful missing-shard characters lead over established Legendary farmers; include all promotions through Legendary, rank usefulness before proximity, and do not manufacture goals for untracked bench units. Account for recurring regular shard rewards (Salvage, Arena, login and daily missions) with sourced stable IDs rather than campaign-only availability. Those regular sources do not block Mythic honors. Keep War-only caps, actual shared resource shortages and unknown inventory distinct; describe community efficiency tradeoffs as mixed advice, not a universal best route.

- Display the game’s visible star count and colour, never cumulative/API star numbers: yellow stars, red stars, blue stars and Mythic wings. Ascending can retain the same visible stars while changing rarity. Share one verified mapping across views. Onslaught should name the next rarity milestone and show its shard requirement; keep the full Legendary path for ranking and put its longer-term counts in the existing evidence disclosure.

- An empty immediate-needs queue does not mean an alliance has no upgrade opportunities. Fill remaining Onslaught places with owned next-rarity projects, ranked by usefulness then known shard proximity, and useful Legendary resource banking. Label future projects and banking honestly; neither creates a verified shortage or automatic orb budget. Keep passive shard exclusions, active War caps and optional Mythic gates. Say to check upgrade costs before honoring a shard-covered project; unranked usefulness and unknown stock remain explicit.

- Character progression uses the shared rarity-colored game-art badge, with visible star count/color (never cumulative counts). Keep exact pinned artwork local, preserve accessible text, and reuse it across Onslaught, Orbs and roster views instead of written star descriptions.

- Resolve known Crusade Mythic roster locks from validated progression (Mythic begins at 16, blue-star Legendary is 15). Keep unresolved slot/relic fallback locks unknown. After a Mythic unit appears, ambiguous lower-tier Crusade equipment variants are references only, omitted from purchase advice across shared equipment and material sources; never claim a specific slot was permanently removed without verified evidence. Recalculate after account sync and retain alternate acquisition routes.

- Equipment, roster, character details, and Cleanout share account-priority allocation. Use saved mode order, pins, and active teams when deciding where a shared copy goes. Scope and search control which results are visible.
