// Mandatory deployments only. https://tacticus.wiki.gg/wiki/Campaign_Event
// Within a trio, use the investment order shown on the planner. This order
// has no bearing on account-wide recommendations or eligibility.
export const campaignEvents = {
    "Adeptus Mechanicus": ["Maladus", "Corrodius", "Pestillian"],
    Tyranids: ["Bellator", "Incisus", "Titus"],
    "T'au Empire": ["Judh", "Xybia", "Hollan"],
    "Death Guard": ["Isabella", "Vindicta", "Roswitha"],
    "Adepta Sororitas": ["Wrask", "Azkor", "Tarvakh"],
    "Dark Angels": ["Aleph-Null", "Imospekh", "Thutmose"],
    Armageddon: ["Snotflogga", "Zapspitta", "Tanksmasha"],
} satisfies Record<string, [string, string, string]>;

export const eventGuidance: Record<string, {guide: string; roles: Record<string,string>}> = {
    "Adeptus Mechanicus": {guide:"admech", roles:{Maladus:"Frontline", Corrodius:"Summons", Pestillian:"Damage support"}},
    Tyranids: {guide:"tyranids", roles:{Bellator:"Summons", Incisus:"Healing", Titus:"Melee damage"}},
    "T'au Empire": {guide:"tau", roles:{Judh:"Ranged damage", Xybia:"Psychic support", Hollan:"Healing"}},
    "Death Guard": {guide:"death-guard", roles:{Isabella:"Healing", Vindicta:"Area damage", Roswitha:"Boss damage"}},
    "Adepta Sororitas": {guide:"sisters", roles:{Wrask:"Shields", Azkor:"Melee support", Tarvakh:"Cleanup"}},
    "Dark Angels": {guide:"dark-angels", roles:{"Aleph-Null":"Summons", Imospekh:"Overwatch", Thutmose:"Ranged damage"}},
    Armageddon: {guide:"blood-angels", roles:{Snotflogga:"Summons", Zapspitta:"Psychic damage", Tanksmasha:"Melee control"}},
};

// Final rarity caps, not minimum investments. https://tacticus.wiki.gg/wiki/Tournament_Arena
const tracks = [
    { mode: "Normal", rarity: "Rare", rank: "Silver I", ability: 26 },
    { mode: "Extremis", rarity: "Mythic", rank: "Adamantine III", ability: 65 },
] as const;

// B missions branch off the main path. A clear alone does not show which
// one-time milestones were earned. https://tacticus.wiki.gg/wiki/Campaign_Event
export const challenges = ["3B", "13B", "25B"] as const;
export const mainMissions = Array.from({length:30}, (_,i) => String(i+1));
export const eventMissions = [...mainMissions, ...challenges];
export type EventMode = typeof tracks[number]["mode"];
export const milestones = ["Cleared", "Bronze", "Silver", "Gold"] as const;
export type Milestone = typeof milestones[number];
export type EventProgress = Partial<Record<string, Milestone>>;

export function trackMilestones(mode: EventMode): readonly Milestone[] {
    return mode === "Normal" ? milestones : ["Cleared", "Gold"];
}

export function readEventProgress(raw: string | null, mode: EventMode): EventProgress {
    if (!raw) return {};
    let saved: unknown;
    try { saved = JSON.parse(raw); } catch { return {}; }
    // Older saves held only the highest main mission cleared.
    if (typeof saved === "number" && Number.isInteger(saved) && mainMissions.includes(String(saved)))
        return Object.fromEntries(mainMissions.slice(0,saved).map(key => [key,"Cleared" as const]));
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};
    const result: EventProgress = {};
    for (const key of eventMissions) {
        const value = (saved as Record<string,unknown>)[key];
        const valid = trackMilestones(mode).find(option => option === value);
        if (valid) result[key] = valid;
    }
    return result;
}

export function setEventMission(progress: EventProgress, key: string, value: Milestone | undefined): EventProgress {
    const next = {...progress};
    if (value) {
        // Earlier missions must have been cleared, but their milestones are unknown.
        for (const mission of mainMissions.slice(0,parseInt(key,10))) next[mission] ??= "Cleared";
        next[key] = value;
    } else {
        delete next[key];
    }
    return next;
}

export function eventSummary(progress: EventProgress) {
    const gold = eventMissions.filter(key => progress[key] === "Gold").length;
    const cleared = mainMissions.filter(key => progress[key]).length;
    const challengeGold = challenges.filter(key => progress[key] === "Gold").length;
    return {gold, cleared, challengeGold, complete: gold === eventMissions.length};
}

export const eventTracks = Object.entries(campaignEvents).flatMap(([event, required]) =>
    tracks.map(track => ({
        ...track, event, required, name: `${event} · ${track.mode}`, finalBattle: mainMissions.length,
    }))
);
