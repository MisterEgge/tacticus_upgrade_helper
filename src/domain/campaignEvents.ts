// Mandatory deployments only. https://tacticus.wiki.gg/wiki/Campaign_Event
export const campaignEvents = {
    "Adeptus Mechanicus": ["Maladus", "Pestillian", "Corrodius"],
    Tyranids: ["Bellator", "Incisus", "Titus"],
    "T'au Empire": ["Hollan", "Xybia", "Judh"],
    "Death Guard": ["Vindicta", "Isabella", "Roswitha"],
    "Adepta Sororitas": ["Tarvakh", "Azkor", "Wrask"],
    "Dark Angels": ["Thutmose", "Imospekh", "Aleph-Null"],
    Armageddon: ["Tanksmasha", "Snotflogga", "Zapspitta"],
} satisfies Record<string, [string, string, string]>;

// Final rarity caps, not minimum investments. https://tacticus.wiki.gg/wiki/Tournament_Arena
const tracks = [
    { mode: "Normal", rarity: "Rare", rank: "Silver I", ability: 26 },
    { mode: "Extremis", rarity: "Mythic", rank: "Adamantine III", ability: 65 },
];

export const eventTracks = Object.entries(campaignEvents).flatMap(([event, required]) =>
    tracks.map(track => ({
        ...track, event, required, name: `${event} · ${track.mode}`, finalBattle: 30,
    }))
);
