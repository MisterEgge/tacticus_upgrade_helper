import data from "../../config/raid_playbooks.json";

export type RaidAction = { character: string; kind: "active" | "attack"; text: string; condition: string };
export type RaidTurn = { turn: number; title: string; setup: string; actions: RaidAction[]; note: string };
export type RaidOrderStep = { title: string; text: string };
type Replay = { url: string; creator: string; tier: string; map: string; lineup: string[]; machine: string };
type BossGuide = { rule: string; position: string; url: string; replay?: Replay; reviewedOn?: string };
export type RaidPlaybook = {
    available: boolean; reason: string; warnings: string[]; positions: { character: string; text: string }[];
    turns: RaidTurn[]; generalOrder: RaidOrderStep[]; bossGuide: BossGuide | null; replayMatches: boolean;
};
export const RAID_PLAYBOOK_SOURCES = data.sources;
export const RAID_PLAYBOOK_REVIEWED = data.reviewedOn;

// Exact turn numbers are only offered for the researched Kariyan/Trajann lineup.
export function raidPlaybook(boss: string, teamName: string, lineup: string[], machine: string | null, firstBurst: 2 | 3 = 3): RaidPlaybook
{
    const bossGuide = (data.bosses as Record<string, BossGuide>)[boss] ?? null;
    const has = (name: string) => lineup.includes(name);
    const supportedTeam = ["Big Hit", "Lavistodes", "Custodes"].includes(teamName);
    const available = !!bossGuide && supportedTeam
        && lineup.length === 5 && new Set(lineup).size === 5 && has("Kariyan") && has("Trajann");
    const reason = !supportedTeam
        ? "This team has no verified fixed turn schedule. Use the action order below."
        : !bossGuide ? "No boss-specific schedule is verified. Use the safe action order below."
            : lineup.length !== 5 || new Set(lineup).size !== 5
                ? "Select five different characters to show this team's battle plan."
                : !has("Kariyan") || !has("Trajann")
                    ? "This six-turn schedule needs Kariyan and Trajann. Use the action order below for this lineup."
                    : "";
    const warnings: string[] = [];
    if (available && !has("Laviscus") && teamName !== "Custodes")
        warnings.push("No Laviscus: use Kariyan and Trajann's setup, but there is no Laviscus finishing attack.");
    if (available && !has("Aesoth")) warnings.push("Without Aesoth, the lineup misses her nearby-ally damage and armour bonus.");
    if (available && boss === "Magnus") warnings.push("Check Gaze before each attack. If the marked character may not survive, skip its attack on Magnus.");
    if (available && boss === "Rogal Dorn")
        warnings.push("While Gunners is active, move out of its marked lane. Summons can trigger it; one critical hit does not end the attack.");
    const positions = lineup.map(character => {
        if (character === "Trajann")
            return { character, text: "Keep Trajann beside the boss. This is required for the extra hits on allies' first attack that is not a basic attack." };
        if (character === "Kariyan")
            return { character, text: `Keep Kariyan beside the boss so his first attack each turn triggers a follow-up.${has("Aesoth") ? " Keep him within 2 hexes of Aesoth whenever a Custodes uses an active ability, so he gets her temporary buff." : ""}` };
        if (character === "Laviscus")
            return { character, text: "Keep Laviscus beside the boss and near enemies your team will hit. Allies' non-Psychic hits build his damage; use his special ability, then immediately attack the same target." };
        if (character === "Aesoth")
            return { character, text: "Keep Aesoth beside the boss if you want to use Vexilla Magnifica on it. Keep damage dealers within 2 hexes whenever a Custodes uses an active ability, so they get Aesoth's temporary buff." };
        if (character === "Gulgortz")
            return { character, text: "Keep Gulgortz near the boss and his melee allies. Use WAAAGH! only before he moves and when an enemy is in charge range." };
        return { character, text: "Keep this character in a safe hex within attack range. Leave the boss-adjacent hexes open for your main melee attackers." };
    });
    const setupSteps = [
        has("Aesoth") ? "If Aesoth can reach the boss, use Vexilla Magnifica before other attacks. It deals damage, but the boss cannot be stunned. Keep damage dealers within 2 hexes of Aesoth when a Custodes uses an active ability; they get her temporary attack and armour boost." : "",
        has("Trajann") ? "Use an active ability with its user beside the boss to increase damage for the rest of the turn. With Trajann beside the boss, each character's first attack that is not a basic attack gets extra hits; basic attacks and summons do not." : "",
        has("Laviscus") ? "Let allies hit enemies beside Laviscus first. Then use Euphoric Strikes and immediately basic-attack the same target with Laviscus to use his bonus." : "",
        has("Gulgortz") ? "Use WAAAGH! before Gulgortz moves, with an enemy in charge range. It summons Ork Boyz and boosts nearby melee attacks." : ""
    ].filter(Boolean);
    const generalOrder: RaidOrderStep[] = [
        { title: "1. Move out of danger", text: "Leave marked attack hexes first, then move into attack range. Keep a safe route open for melee characters." },
        { title: "2. Set up team bonuses", text: setupSteps.length ? setupSteps.join(" ") : "If an ally can buff the team or mark an enemy, use that ability before the attacks it helps. Otherwise, go straight to damaging abilities." },
        { title: "3. Use damage abilities", text: "Use special abilities that damage the boss while it is in range. Save area attacks for clustered adds; do not spend a boss-limited attack on a low-value target." },
        { title: "4. Finish with attacks", text: "Use remaining basic attacks while it is safe. If the boss moves or pushes your team, restore the formation before the next turn." }
    ];
    const turns: RaidTurn[] = [];
    if (available) {
        const aesothTurns = firstBurst === 3 ? [2, 5] : [3, 6];
        const laviscusTurn = has("Aesoth") ? 6 : firstBurst === 3 ? 2 : 3;
        for (let turn = 1; turn <= 6; turn++) {
            const burst = turn === firstBurst || turn === firstBurst + 3;
            const activator = burst ? "Kariyan" : has("Aesoth") && aesothTurns.includes(turn) ? "Aesoth" : turn === 4 ? "Trajann" : null;
            const actions: RaidAction[] = [];
            const used = new Set<string>();
            const active = (character: string, text: string, condition: string) => {
                actions.push({ character, kind: "active", text, condition });
                if (character !== "Laviscus") used.add(character);
            };
            if (activator === "Kariyan") active("Kariyan", "Use Martial Inspiration on the boss; Kariyan makes a follow-up attack after it resolves.", "Kariyan and Trajann must be beside the boss. Use it only when safe; this starts the team's bonus-damage window.");
            if (activator === "Aesoth") active("Aesoth", "Use Vexilla Magnifica on the boss. It deals damage, but the boss is immune to its stun.", "Aesoth must be beside the boss. Damage dealers within 2 hexes of Aesoth receive her temporary attack and armour boost.");
            if (activator === "Trajann") active("Trajann", "Use Moment Shackle before the damage sequence. It heals and protects Trajann, then sets up his bonus for allies' attacks.", "Keep Trajann beside the boss. His bonus does not improve counterattacks on the enemy turn.");
            if (turn === 6 && has("Gulgortz") && boss !== "Ghazghkull")
                active("Gulgortz", "Use WAAAGH! before nearby melee allies attack.", `Gulgortz must not have moved and must have an enemy in charge range. Keep ${has("Laviscus") ? "Laviscus" : "the melee attackers"} beside the boss.`);
            const order = ["Kariyan", ...lineup.filter(name => !["Kariyan", "Trajann", "Aesoth", "Laviscus"].includes(name)), "Trajann", "Aesoth"];
            const attacks = [...new Set(order)].filter(name => has(name) && !used.has(name));
            if (boss === "Ghazghkull" && has("Laviscus")) attacks.splice(used.has("Kariyan") ? 0 : 1, 0, "Laviscus");
            else if (has("Laviscus")) attacks.push("Laviscus");
            for (const character of attacks) {
                if (character === "Laviscus" && turn === laviscusTurn)
                    active("Laviscus", "Use Euphoric Strikes, then immediately basic-attack the same target with Laviscus.", boss === "Ghazghkull" ? "Do this only if both actions fit within the remaining attack limit. Do not let another attack use the critical-hit bonus." : "Let allies build his damage first. Do not let another attack use the critical-hit bonus.");
                actions.push({
                    character,
                    kind: "attack",
                    text: character === "Laviscus" ? "Basic-attack the boss with Laviscus's built-up damage bonus." : character === "Kariyan" ? "Basic-attack the boss; Kariyan makes a follow-up attack." : "Basic-attack the boss.",
                    condition: character === "Laviscus" ? boss === "Ghazghkull" ? "Use before low-value attacks spend the remaining attack limit." : "" : character === "Kariyan" ? "Keep Kariyan beside the boss for his follow-up." : ["Trajann", "Aesoth"].includes(character) ? "" : "Use this character's special ability only when it can help without breaking the order above."
                });
            }
            turns.push({ turn, title: burst ? "Kariyan's damage turn" : turn === 1 ? "Move into position" : turn === 6 ? "Finish the turn" : "Build damage",
                setup: boss === "Rogal Dorn" ? "Move out of marked firing and bombardment hexes. Attack from behind when safe; avoid sending summons through Gunners. Re-form beside the boss only after the lane is safe."
                    : turn === 1 ? "Move Kariyan and Trajann beside the boss. Keep melee attackers in safe adjacent hexes and ranged attackers in range."
                        : `First leave marked danger hexes. Then put Kariyan and Trajann beside the boss${has("Aesoth") ? " and bring allies back within Aesoth's 2-hex support range." : "."}`,
                actions,
                note: turn === 1 ? "If you cannot reach the boss safely, move into position and start the damage sequence next turn."
                    : activator ? "After the setup ability finishes, use damage abilities before basic attacks. With Trajann beside the boss, each character's first attack that is not a basic attack gets extra hits."
                        : "No team setup ability is scheduled this turn. Use safe basic attacks and save abilities that need a better target." });
        }
    }
    const replay = bossGuide?.replay;
    return {
        available, reason, warnings, positions, turns, generalOrder, bossGuide,
        replayMatches: !!replay && lineup.length === 5 && replay.lineup.every(has) && machine === replay.machine
    };
}
