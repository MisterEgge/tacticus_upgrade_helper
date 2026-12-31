# Interface design

## Design for every player's progression

- Read this guide and the relevant linked page guide before every interface change. Show shared context once above the views it describes. Repeat only what players need to identify a row or compare distinct values.
- Keep only text that immediately helps the player decide or act on the current page. Omit storage details, implementation notes, repeated guidance and descriptions of obvious controls. Keep meaningful warnings and actionable errors.
- Show resource guidance only when the app can give a specific answer. Keep verified prices, balances, shortfalls and progression limits. Omit generic reminders such as “check coins” and empty detail rows. Never imply affordability from partial data. When a missing value blocks a decision, show a specific way to resolve it only if one exists.
- Let a clear title stand on its own. Skip category labels and introductions that repeat the tabs. Add a disclosure only when it reveals a decision, tradeoff or evidence the player cannot already see. In Transfers, show the recipient, replacement and donor once, with slots, levels and priority context.
- Before shipping a change, compare related views side by side, especially different modes on the same page. Check the information included, labels, column order, icons, text colors, font weights, spacing, goal states and missing data at desktop and phone widths. Use one shared component when the player is making the same decision.

- Help players organize their roster and choose upgrades at any stage, from unlocking the first campaign to completing advanced modes. Use the player's roster, recorded progress and chosen goals. Never assume a particular account, endgame focus or completed prerequisite.
- Name the page for the full task. Reserve difficulty names, star targets and other qualifiers for the rows or modes they describe, unless a narrower page was explicitly requested. Make the starting path visible even when the current account has moved past it.
- Keep the player's choices distinct from suggested investments and game requirements. Show missing characters, unknown progress and unavailable targets honestly. Research missing recommendations before adding controls. Leave unverified targets under review. Never use a higher difficulty's target as a prerequisite for an earlier one.
- Keep recommendations beside the goal they serve. Cover new, partial and advanced rosters in tests. Check that changing progress preserves the player's place and leaves other modes intact.
- Keep shop catalogs as data for relevant item recommendations. Show item names and icons inline. Omit standalone shop browsing, stock tracking pages and links to them.
- Help players decide who to upgrade and what rank to aim for. Leave energy-based rank material tracking out of all player-facing views, including campaign nodes, recipes, farming queues, shortages, lifetime demand and links from character, raid or war plans. Keep orb, badge and ascension planning available. Internal data can support other calculations without exposing a material tracker.

Use this file for decisions specific to this app and its pages. Follow the [site design system](./site-design-system.md) for shared layout, responsive behavior, and visual styles. Record new interaction and display rules here as they are agreed.

Use the Guild Raid Roadmap as a model. It starts with the next checkpoint for the selected team, shows each character's immediate target, and links to the place where the player can act. Later checkpoints, full costs, and sources open on demand.

- Start with the player's current goal and the next action. Use the synced roster, inventory, and active plan to determine what belongs on the page.
- Show the few items that can affect this decision. Keep broader catalogs and other plans available through their own views.
- Keep recommendations visible when players choose an alternative. Give them a clear way to edit the current selection and update every dependent view immediately.
- Offer every valid choice even when one is recommended. Show missing prerequisites beside incomplete options. Enforce game rules and ownership when applying a choice. A gap in the recommendation data should leave the choice available.
- Put prerequisites and practical consequences beside the action they affect. Move detailed reasoning, sources, and future investment into disclosures.
- Reuse the app's existing navigation, portraits, rank badges, and collapsible sections. Check the default view on a narrow screen and make edits keyboard-accessible.
- Follow the game's visual language across the app. Use the shared character portrait in summaries, lists and tables wherever artwork exists. Keep names accessible through alt text and tooltips when the same names already appear in the adjacent table. Check the rendered result for duplicate labels and missing portraits. Prefer authentic artwork for characters, ranks, abilities, equipment and resources wherever available. Reuse shared components, keep accessible names and provide a readable fallback if artwork is missing. Only show game controls such as an upgrade plus when the app offers that action.
- Use each unit's own active and passive icons in that order. Overlay a dark, high-contrast level badge on the lower-left edge. Show current/goal (for example, 26/26 or 30/26) even after reaching a goal. Preserve ranges and use a question mark for unknown levels. Show only the current level when no goal exists.
- Confirm actions in place and name the changes when the result would otherwise be hard to see.

## Orbs

- Open on Orbs and keep the alliance selection and plan settings when switching to Forge. Show a running conversion preview. Add the previous batch to owned stock before protecting each tier’s planned demand. Leave remainders in their original tier. Keep unknown balances unknown, show batch badge and coin costs on demand, and use only current inventory for shopping suggestions.

## Guild Raid battle guide

- Keep replay links under the live lineup. Search by boss and team comp or by boss and all five characters. Feature a boss video when at least three characters overlap. Label partial matches and reserve a full match for the same five and machine.

- Show boss cues for every team, even without a verified team rotation. Match each visible marking or risk condition to the ability, timing and move that preserves damage. Distinguish immediate reactions from delayed hits.
- Label player-observed movement as an estimate and link its evidence. Avoid fixed turn scripts or landing tiles when map geometry, targets or support effects can change them. Reset the selected cue when changing bosses.

- Keep character portraits and names in context. The Characters roster and individual character pages are retired. Never link to them. Route actionable upgrades directly to the appropriate mode, equipment, badge or orb planner.
- Order Available Shards by first obtainable mission in the base campaign. Deduplicate across difficulties and append additional rewards from harder missions in mission order.

## Dashboard and equipment priorities

- Keep equipment task tabs directly below search unless a missing team needs attention. Omit the general goals and caps disclosure.
- Use sortable tables for Shop upgrades and Refine inventory. Start Shop upgrades and Refine on All rarities. Keep the labeled Item rarity selector available with counts for every target tier, including zero. Offer a reset for empty selections. Label items by rarity in mixed tables only. Sort by lowest slot number and item name. Place quantity before the recipient column. Show each portrait once with the character and slots in its tooltip. List alternative shops with prices inline. Keep rows static. Mark random offers with an asterisk and explain it once. Show common refresh schedules once per list. Keep prices and counts visible on phones, with portraits below the item. Sorting and filtering preserve allocations.

- Use the in-game Cleanout order of Crit Item, Block Item, Defensive Item, Crit Booster and Block Booster. Open the first category with salvage, otherwise the first stocked category. Keep search active across tabs and preserve unclassified gear for review. Apply tabs after reserving equipment.

- Cleanout defaults to owned and locked characters with an owned-only option. Give owned slots first pick. For spare copies use Common before account level 20, Rare at 20+, and Epic at 20+ with a blue star or at any level with a Mythic character. Use Common for an unknown level without Mythic evidence. Use unlock rarity as a target. Reserve the best compatible substitute down to the account minimum when higher tiers run out. Label temporary gear in recipient details. Respect the Equipment planner’s assigned copies first, including those needing refinement. Reserve at most one remaining upgrade per open slot using the shared equipment preferences and equipped family. Show level-1 salvage and keep quantities together, with recipient and level details on demand. Hold unresolved and lower-chance block items for review.

- Pair each portrait with a linked objective. Show rank changes side by side, the specific ability with its current and goal levels, and item or resource art alongside readable costs. Show each blocked ability in the badge list even when another upgrade is ready. Distinguish possible honor rewards from guaranteed amounts.

- Keep every Upgrade focus tab visible by wrapping extra tabs. Open Upgrade focus on the first enabled mode. Show Campaigns, Raid and War in the player's saved order, followed by Next, then excluded modes and resource tabs. Campaigns uses the planner’s verified unfinished base and Elite 3★ recommendations, one next unmet rank per owned character. Exclude cleared difficulties, unknown progress and Campaign Events. Use the selected Raid lineup and active War teams, including saved substitutions. Respect pins, surface ready upgrades and apply the relevant roadmap or tier caps. Keep the combined account queue in Next.
- Show gear rarity in words beside the game badge. Use the game's badge for color and the same neutral, regular-weight label at every tier. Reuse GearLevel for equipped, replacement and donor items. Filter the displayed results within each equipment task, including ready copies and team goals. Show counts for available tiers and hide single-tier filters in Equip now and Transfers. Filtering must preserve reservations.

## Equipment · Specific Character

- Search the synced owned roster. Group swaps by the receiving slot. Keep the slot number, equipped item, rarity, level, and swap count visible in its heading area.
- Start each slot collapsed and let players expand slots independently using the shared disclosure control. Keep the control keyboard-accessible and the comparison readable on a narrow screen.
- List compatible equipped upgrades from highest to lowest item level. Put donor portraits, items, and active account priority labels together. Name the donor's slot only when it differs from the receiving slot.
- Use amber with **Not Recommended** for protected donor gear. For each receiving slot, use green with **Recommended** only for the highest available item level among donors marked **No active priority**. Equally high options can share the label. Keep text labels visible alongside color.

## Campaign priorities

- Split each tab footer into Normal and Elite for campaigns or Normal and Extremis for events. Show a check only for a fully cleared difficulty, synchronized with the corresponding switch. An unmarked label leaves completion unknown.

- Show Available Shards directly below Required Characters on the main view of every campaign and event. Use the same cards for both lists. A subtly lighter background, thin border and padding help the portrait and bold character name stand out from the page. Combine repeatable character drops across difficulties, keep mirrors separate and show each character once with a portrait and name regardless of ownership. Leave energy costs and material farming out.
- Place one compact Required Characters summary with a role below each name between the campaign tabs and the two difficulties. Both tables show Character, Current Rank, 3★ Rank Goal and Active / Passive. When the player meets or exceeds the goal, outline Current Rank in green with a check. Leave the goal unhighlighted and omit step counts. Keep evidence and longer notes in a disclosure. Events follow the same layout with Rank Cap for the event ceiling.
- Sort each mandatory trio by campaign investment order with the carry first. Keep the order stable across roster subsets and difficulties. Filter already met or unavailable upgrades out of actionable priorities without reshuffling the remaining characters. Event ordering applies only within that event.

- Wrap campaign tabs onto additional rows without horizontal scrolling. Stack each campaign above its mirror. Match each tab to the artwork of its required characters’ shared faction. Derive the faction from the verified trio in the full catalog. Ignore tab position, event title and ownership. Use neutral styling for mixed or unknown factions. Check that matching colors communicate a real relationship across all visible tabs. Give the selected tab a solid fill and keep keyboard focus visible. Show both difficulties side by side when each has at least 600px, with the base campaign or Normal event on the left. Stack them on narrower screens. Keep the shared portrait summary above both panels and let each collapse independently. Use the campaign name alone for the base version and append “Elite” only to its Elite counterpart. Keep upgrade priorities in the matching campaign and difficulty. Show a 3★ rank goal for each mandatory character, including unowned characters. Keep the recommendation visible when met. Do not substitute a personal goal selector.
- Review campaign-specific guides alongside independent player reports. Use practical full-medal targets, explain differences from low-investment clears and disclose extra teammates or high ability levels. Keep the evidence links beside the recommendations. Rank goals are estimates, never a guarantee or an unlock requirement.
- Give each difficulty one Fully Cleared switch. A full campaign clear means 3★ on every mission. A full event clear means Gold on every mission including challenges. Keep the switch visible when collapsed. Collapse immediately on completion with a green ✓ 100% complete badge and remove that difficulty from recommendations. Reopen on undo. Allow independent inspection of completed goals. Respect verified full clears. An unchecked switch alone does not establish unfinished progress.

- Assign numbered campaign priority from verified unfinished regular or Elite progress for mandatory characters and explicitly selected helpers. Label helpers as helpers and keep unverified completion out of the priority order.
- Keep gear reserved for explicitly assigned helpers until Elite three-star completion is confirmed in account data or entered in the Campaigns page. A final battle clear alone leaves the reservation in place. Faction eligibility gives players a pool of possible helpers.
- Group Normal and Extremis under each Campaign Event tab. Keep each difficulty independent. Omit mission counters, milestone editors and separate challenge tracking. Show verified mandatory trios and final rarity caps as goals only. Keep events out of priority and gear recommendations.
