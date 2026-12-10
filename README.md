# Tacticus Upgrade Helper

Account-specific upgrade analysis for **Warhammer 40,000: Tacticus**.

## Run the app

Start it with `npm ci` followed by `npm run dev`, then visit [http://localhost:3000](http://localhost:3000).

For Git Bash on Windows, see the [local startup instructions](output/RUN-LOCALLY.txt).

## Working on the app

- [AGENTS.md](AGENTS.md) has Garrett's standing instructions for changes, verification, and merges.
- [Development playbook](DEVELOPMENT_PLAYBOOK.md#what-to-tell-the-assistant) has examples of useful requests and the checks behind a finished change.
- [Interface design](docs/interface-design.md) records how each screen should behave and links to the shared [site design system](docs/site-design-system.md).
- [TODO](TODO.md) tracks deferred work. [Project review](PROJECT_REVIEW.md) records past findings and decisions.

## Character upgrades

The **Upgrades** tab in Guild War (`/war-defense?view=upgrades`) lists owned characters whose rank upgrades open source-backed defense or offense lineups. Choose Silver I or Gold I. Upgrades are grouped by team, with Current/Target icons, Core or Flex option roles, and material-planning links. Core trio names stay consistent across Upgrades and Guild War regardless of slot, tier, source ordering, or flex selection; exact five-character records use their full lineup. Guild War team cards link directly to that team?s upgrade view. Shared characters can appear in multiple team projects, but only once within a team. Suggested five-character lineups, flex alternatives, and reassignment notes stay collapsed.

Ranking balances sample-aware evidence against the whole lineup's remaining rank steps; it is not an energy estimate or a predicted win-rate increase. All five must be owned, and core/flex/exact cohorts need at least 100 attacks. Already-ready flex alternatives with equal or better evidence suppress redundant upgrade projects. Core/flex samples overlap and are never summed or presented as an exact five-character rate. Silver/Gold are rank planning thresholds, not source filters; source dates, scope and limits are disclosed on the page. Team membership and account priorities are unchanged until the player edits them.

## Your priorities

Use **Set priorities** beside Sync Account (then **Update priorities** after saving), or visit `/priorities`. Reorder unfinished campaigns, Guild Raid and Guild War, turn off modes you do not want to invest in, and optionally pin up to 30 owned characters above the mode order. The default is unfinished campaigns, then Raid, then War. Campaign priority requires verified unfinished progress in a regular campaign variant, including Elite.

These preferences guide dashboard actions, shared equipment reservations and transfers, orb allocations, the default badge budget and farming queue, and Onslaught ordering. Explicit mode and full-roster views remain available. Pins do not change team membership, compatibility, XP or rarity requirements. A pinned character without a mode goal contributes only its next orb milestone, not an assumed Legendary goal. Unknown campaign progress still protects donor gear.

Signed-in users save priorities in their own Supabase user metadata, across devices and account syncs, without a database migration. The local single-user app saves an HTTP-only browser cookie; clearing browser data resets that local preference. Changes take effect after Save without regenerating the report.

## Hosted accounts (auth-first)

### Supabase setup

1. Create a Supabase account and project at [supabase.com/dashboard](https://supabase.com/dashboard). Choose a project name, database password, and region; keep the database password private.
2. In **Project Settings → API**, copy the Project URL and the publishable key (or legacy `anon` key). Do not use or expose the `service_role` key.
3. In **Authentication → Providers → Email**, enable email/password sign-in and email confirmations. In **Authentication → URL Configuration**, set the Site URL to `http://localhost:3000` and add `http://localhost:3000/auth/callback` to the redirect URL allowlist for local development.
4. Open **SQL Editor**, run [the profile migration](supabase/migrations/20261030000000_user_profiles.sql), and confirm it succeeds.
5. Add these entries to your existing `.env` (do not overwrite it; it may already contain `TACTICUS_API_KEY`):

   ```dotenv
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-or-anon-key
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   ```

6. Generate an encryption secret with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` and add the output to `.env` as `TACTICUS_CREDENTIAL_ENCRYPTION_KEY=...`. Keep this server-only key private and backed up; losing it makes saved game API keys undecryptable.
7. Restart the dev server with `npm run dev`, then visit `http://localhost:3000/signup`. Supabase must be configured before signup, verification, login, and password reset can work.

For a deployed site, change the Site URL and `NEXT_PUBLIC_SITE_URL` to its HTTPS origin and add `https://your-site/auth/callback` to the redirect allowlist. Set `TACTICUS_CREDENTIAL_ENCRYPTION_KEY` to a new 32-byte hex secret generated with the command in `.env.example`; configure it as a server-only deployment secret and never commit or expose it.

To let users connect their game API key, run [the credential migration](supabase/migrations/20261102000000_user_game_credentials.sql) in the Supabase SQL Editor. The Settings page verifies each key with Tacticus and stores it AES-256-GCM encrypted in that user's RLS-protected row. The Sync Account button fetches that user's player data and saves the generated report in the same private row; planning pages read only the signed-in user's report. Hosted accounts sync manually for now. Without Supabase variables, the existing local single-user app and daily sync remain available.

Guild War defense can import saved TacticusXYZ HTML exports with `npm run import:war-defense -- "path/to/page.html"`. See [defense data and selection](docs/war-defense-data.md) for source limits and refresh instructions.

The [Machine of War investment assessment](docs/machine-investment-assessment-2026-10-23.md) covers low-level utility, ability breakpoints, rarity priorities and the remaining resource-planner work.

The tool reads an official Tacticus `player.json` export and generates:
- a Legendary equipment shopping watchlist,
- ability-level priorities,
- an Uncommon-badge queue for abilities below level 17,
- account-specific recommendations driven by character value rather than rarity alone.

## Data model

Player and Guild exports, campaign history, and `output/upgrade-report.json` are local account state and are ignored by Git. Keep them on your PC: the app reads the local report, and `npm run refresh` fetches the exports and regenerates it. Refreshing does not require committing anything. Campaign history preserves past observations and should be backed up separately if you want to retain it.

A fresh checkout starts without account data. Install dependencies with `npm ci`, set `TACTICUS_API_KEY` in local `.env`, then run `npm run refresh` and `npm run dev`. The app can start without a report, but account dashboards show an unavailable state until refresh succeeds. `.env` remains ignored. Shared game catalogs under `data/game/`, the character catalog, and recommendation configuration stay committed; tests use synthetic account inputs rather than personal exports. GitHub Actions may generate a report artifact, but does not commit account data or update your local files.

Maintained recommendation data lives under `config/`:
- `character_priorities.json` — account/value weighting and notes.
- `ability_targets.json` — researched active/passive targets and confidence/source.
- `equipment_watchlist.json` — exact desired Legendary items and intended recipients.

This separation lets a new player export regenerate the report without rewriting the recommendation engine.

## Current policy

- Newly unlocked abilities are assumed to be raised to level 9 immediately.
- The current badge project is to bring useful abilities through the **Uncommon tier to level 17**.
- Garbage/low-value abilities may be deferred.
- Legendary equipment is allocated to the highest-value compatible character, not blindly to any under-rarity slot.
- Scarce inventory is never counted twice.

## Account sync

`npm run refresh` fetches Player, Guild, and Guild Raid data. Guild Raid hero details provide the latest observed per-character raid power when the Player API response supplies the account user ID.

The running app automatically refreshes once per Central calendar day at **4:00 a.m. America/Chicago**, including daylight saving changes. If the server starts after a missed cutoff, it catches up immediately. A manual sync after the cutoff satisfies that day. Failed runs retry after 15 minutes. Manual and scheduled requests share a lock within the Node server, and reports are replaced atomically after successful analysis. Open pages check sync status every minute and on window focus, then reload their account data after a completed sync.

Automatic sync needs `TACTICUS_API_KEY` in the server environment or local `.env` and a running Node server. Set `TACTICUS_AUTO_SYNC=false` and restart to disable it; the manual button remains available. The header shows whether auto-sync is enabled. A stopped or sleeping PC cannot run local sync; it catches up when resumed or started. Deployments that freeze serverless instances need an external scheduler instead of this in-process timer. Multiple independent server replicas require shared coordination.

GitHub also schedules the existing analysis workflow at 4 a.m. Central using the repository API-key secret. It runs the full refresh and saves the report artifact; it does not overwrite the local app’s files or commit account data. GitHub may queue scheduled runs past their nominal start time. The local server remains responsible for the displayed app data.

The requested time is independent of the game’s daily reset (midnight UTC: 7 p.m. CDT / 6 p.m. CST).

### Material completion

Resources → Material completion shows lifetime upgrade demand through a selected rank ceiling (Adamantine II by default). It includes nested crafting ingredients, skips equipped slots, and shares finished/intermediate/base inventory once across the owned roster. Search by material or recipient and filter for finished materials, stocked requirements, shortages, or unowned users.

“Done — owned” means no remaining owned-character uses through the ceiling; “Done — catalog” also has no unowned-character uses in the synced catalog. “Stocked” means inventory covers remaining uses. New characters, future ranks, Machines of War and other sinks remain outside this calculation. Unknown progress or recipes cannot prove completion; unallocated inventory is not a salvage recommendation.

### Elite farming gaps

Resources → Elite farming gaps lists every farmable upgrade material without a confirmed unlocked Elite source. Any unlocked Elite alternative removes the material. Locked nodes, unknown progress, and absent Elite sources are separate states. Mythic materials are hidden by default; stocked/finished materials can also be hidden. The selected rank ceiling controls owned demand, while the source audit always covers the full synced material catalog.

Campaign opportunities show each material's earliest locked Elite unlock and compare expected farming energy with the best confirmed unlocked alternative. Each campaign is an independent option, so overlapping savings cannot be added together. Estimates exclude campaign-clear energy, character investment and daily attempt limits. Unknown coverage/demand never produces a guessed campaign recommendation.

## Dashboard development

Use Node 24 and `npm ci`. Set `TACTICUS_API_KEY` in a local `.env`, then run
`npm run refresh` and `npm run dev`. Account data is read on each request, so a
production server picks up refreshed reports without rebuilding. A missing export
or API key is not replaced with demonstration or historical account values.

### Automatic local updates on Windows

After getting the latest scripts once, run this in the **VS Code PowerShell terminal**
from your local repository folder:

```powershell
git switch main
git pull --ff-only origin main
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\install-auto-pull.ps1
```

This installs a Windows task that checks every two minutes while you are signed
in. It updates **only local `main`**, using `git pull --ff-only`; it never
switches branches, commits changes, discards edits, or merges into a feature
branch. Git preserves unrelated local edits and refuses an update that would
overwrite them. VS Code sees updated files automatically. The task uses the Windows
certificate store for Git HTTPS verification; it does not disable SSL checks.

To pause or resume auto-pull, run either command in PowerShell. Pausing keeps
the task and its settings, and does not stop a pull already in progress:

```powershell
Disable-ScheduledTask -TaskName 'Tacticus Upgrade Helper - Auto Pull Main'
Enable-ScheduledTask -TaskName 'Tacticus Upgrade Helper - Auto Pull Main'
```

To change the interval, run the installer again from the repository folder.
For example, check every 15 minutes:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\install-auto-pull.ps1 -IntervalMinutes 15
```

The installer accepts 1–1440 minutes and runs one pull immediately. Reinstalling
also enables the task; use the pause command afterward if you want it off.
Check its current state with
`Get-ScheduledTask -TaskName 'Tacticus Upgrade Helper - Auto Pull Main'`.

If the one-time pull fails with a certificate error, set the Windows TLS backend
for this checkout and retry:

```powershell
git config --local http.sslBackend schannel
git pull --ff-only origin main
```

If the certificate is not trusted by Windows, it must be installed into the
Windows trust store by whoever manages that certificate. The scheduled task
records successful updates and failures in
`$env:LOCALAPPDATA\TacticusUpgradeHelper\auto-pull.log`. It quietly skips a
branch other than `main`. Remove the task with
`Unregister-ScheduledTask -TaskName 'Tacticus Upgrade Helper - Auto Pull Main' -Confirm:$false`.

Validation (no account key required):

```bash
npm test
npm run typecheck
npm run build
npm run test:smoke
python -m pytest -q
```

Install `pytest` and `requirements.txt` for the existing Python tests. The HTTP
smoke test uses a labeled synthetic fixture in an isolated temporary directory;
it never writes to the real account export or report. CI runs both test suites,
typecheck, production build, and HTTP smoke checks before account analysis.

The Farming page accepts a character and target rank. It excludes upgrades
already equipped at the current rank, consumes finished/intermediate materials
before expanding recipes, and shares one inventory ledger across all goals.
Missing inventory, slot data, or recipes produces an explicit unavailable state.
Accessible farming battles are not necessarily eligible for raids.

Campaign snapshots are local under `data/history/campaigns/`. Schema v2 preserves
changed roster/progression observations and records advances separately. The
first observation is a baseline, not a recent clear. Previous schema snapshots
remain untouched; their character matching may be unreliable. No snapshot proves
which upgrade caused a clear or establishes three-star completion. Campaign
targets without campaign-specific evidence remain under research.

### Onslaught recommendations

Onslaught, Orb priorities, and Badge Budget use Imperial, Xenos, and Chaos tabs. Onslaught keeps independently collapsible rarity sections inside each tab, with up to three choices per current character rarity; rarities without eligible choices appear in a compact summary. Enable optional Mythic goals to include those investments. Sector choices and rarity expansion state survive switching tabs.

Orb shopping defaults to shard-ready account priorities: selected Raid members, unfinished campaign goals, active War targets, and useful planning floors. War-only characters at their cap and untracked bench investments are excluded. Use **Show all shard-ready characters** for the full-roster readiness audit. Mythic and extra-star upgrades remain optional. Each tab shows only its own alliance totals; inventory allocation and forge protection still use the complete plans.

See [PROJECT_REVIEW.md](PROJECT_REVIEW.md) for the targeted functionality and efficiency review and verified follow-up gaps.

### Equipment priority

Equipment uses your saved account priorities to assign shared inventory. Equip now, Transfers, Refine, and Shop upgrades have separate tabs; Equip now also has a Minimize/Show control. Focus and search apply across the tabs. Equipment, character pages, roster actions and Cleanout use the same assignments.

Choose **Specific Character** under Upgrade focus to inspect current gear and expand swaps for each slot. Compatible swaps are ordered by item level. The green **Recommended** label marks the highest-level options from donors with **No active priority**. Protected donors appear in amber. The donor's slot is shown when it differs from the receiving slot.

Rank and rarity badges use local game artwork, including rank numerals and the exact progression stars. Their source commit and image hashes are recorded in `public/ranks/SOURCES.json`, `public/rarity/SOURCES.json`, and `public/progression/SOURCES.json`. Full names remain available to screen readers and on hover; failed or unverified images fall back to text. Native select options retain readable rank names.

The Equipment > Transfers tab (`/equipment?tab=transfers`) reassesses equipped Legendary items against current equipment upgrades. It protects the selected Raid lineup, recorded Raid core/flex options, saved War teams, planned roles, and unfinished or unknown mandatory campaign characters, plus explicitly assigned optional helpers. Eligibility, faction, alliance, usefulness, and generic Campaign focus never make a character required or automatically add campaign priority/protection. Optional helpers use `campaignHelpersFor` assignments in `config/character_priorities.json` (Jain Zar is explicitly assigned to Saim-Hann per the account plan). Helpers are labeled separately from mandatory characters, and unknown completion is not labeled unfinished. Campaign donors stay blocked regardless of recipient pins or priority scores until their assigned campaign variants are complete. Reviewed eligibility rules and wiki sources are in `config/campaign_rosters.json`. Catalog-wide regressions check every character/campaign pairing, full and individual account rosters, unknown and completed campaigns, and a future optional character; they expand automatically with the catalog. Suggested transfers use exact compatible items, respect character rarity and replacement refinement, prefer ready inventory, and reserve each donor copy and recipient slot once. Each transfer starts with the recipient and slot, shows the current item and replacement, and names the lower-priority donor. Only suggested transfers appear in this tab; protected holdings and items without a useful move are omitted. The former `/reallocation` route redirects here and has no separate navigation entry.

Guild Raid uses separate Team, Battle guide, Side bosses, and Upgrades views. Side bosses follows the selected boss with two compact encounter cards: approach, positioning hazards, main-boss benefits, and linked mechanics/health thresholds. The guide covers all 11 supported bosses; Tervigon Omega Prime's encounter abilities remain explicitly unverified. These notes do not change your saved main Raid team. Positioning remains available without a researched turn rotation. See [the Guild Raid design notes](docs/raid-page-design.md) for layout and player-facing copy guidelines.

The Raid roadmap includes a selected-team rarity plan with next promotion costs and first-Mythic timing. Its editable Raid-first priorities and reviewed sources live in `config/raid_rarity_priorities.json`. Current checkpoint rarity gates precede long-term Mythic goals; shared orbs are allocated once per alliance, and full-path estimates are kept separate from the next spend.
