# Interface design

Use this file for decisions specific to this app and its pages. Follow the [site design system](./site-design-system.md) for shared layout, responsive behavior, and visual styles. Record new interaction and display rules here as they are agreed.

Use the Guild Raid Roadmap as a model. It starts with the next checkpoint for the selected team, shows each character's immediate target, and links to the place where the player can act. Later checkpoints, full costs, and sources open on demand.

- Start with the player's current goal and the next action. Use the synced roster, inventory, and active plan to determine what belongs on the page.
- Show the few items that can affect this decision. Keep broader catalogs and other plans available through their own views.
- Keep recommendations visible when players choose an alternative. Give them a clear way to edit the current selection and update every dependent view immediately.
- Offer every valid choice even when one is recommended. Show missing prerequisites beside incomplete options. Enforce game rules and ownership when applying a choice. A gap in the recommendation data should leave the choice available.
- Put prerequisites and practical consequences beside the action they affect. Move detailed reasoning, sources, and future investment into disclosures.
- Reuse the app's existing navigation, portraits, rank badges, and collapsible sections. Check the default view on a narrow screen and make edits keyboard-accessible.
- Confirm actions in place and name the changes when the result would otherwise be hard to see.

## Equipment · Specific Character

- Search the synced owned roster. Group swaps by the receiving slot. Keep the slot number, equipped item, rarity, level, and swap count visible in its heading area.
- Start each slot collapsed and let players expand slots independently using the shared disclosure control. Keep the control keyboard-accessible and the comparison readable on a narrow screen.
- List compatible equipped upgrades from highest to lowest item level. Put donor portraits, items, and active account priority labels together. Name the donor's slot only when it differs from the receiving slot.
- Use amber with **Not Recommended** for protected donor gear. For each receiving slot, use green with **Recommended** only for the highest available item level among donors marked **No active priority**. Equally high options can share the label. Keep text labels visible alongside color.

## Campaign priorities

- Within each status, show one campaign at a time using a scrollable tab row. Keep both event difficulties under the event name when they share a status. Give account priorities their own tab under In progress when available.

- Assign numbered campaign priority from verified unfinished regular or Elite progress for mandatory characters and explicitly selected helpers. Label helpers as helpers and keep unverified completion out of the priority order.
- Keep gear reserved for explicitly assigned helpers until Elite three-star completion is confirmed in account data or entered in the Campaigns page. A final battle clear alone leaves the reservation in place. Faction eligibility gives players a pool of possible helpers.
- Show Campaign Events after Elite campaigns in both status tabs. Save Normal and Extremis clears separately in this browser. Mission 30 completes a track regardless of stars or optional B missions. Show verified mandatory trios and final rarity caps as goals only. Keep events out of priority, farming and gear recommendations.
