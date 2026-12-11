import type { RaidTeam } from "./raidMeta";

// Stable official unit IDs, kept separate from the deployable character catalog.
export const RAID_MACHINES = [
    { id: "tyranBiovore", name: "Biovore" },
    { id: "ultraDreadnought", name: "Galatian" },
    { id: "blackForgefiend", name: "Forgefiend" },
    { id: "deathCrawler", name: "Plagueburst Crawler" },
    { id: "necroReanimator", name: "Reanimator" },
    { id: "thousDaemonPrince", name: "Z'Kar" },
    { id: "astraOrdnanceBattery", name: "Malleus Rocket Launcher" },
    { id: "orksRukkatrukk", name: "Rukkatrukk" },
    { id: "darkaStormSpeeder", name: "Storm Speeder" },
    { id: "tauBroadside", name: "Tson'ji" },
    { id: "adeptExorcist", name: "Exorcist" }
] as const;

export function recommendedRaidMachine(team: RaidTeam): string | undefined
{
    return team.machine?.name ?? team.recommendation?.machine;
}

export function raidMythicNames(roster:readonly {id:string;name:string;rarity:string}[]):Set<string>{
    return new Set(roster.filter(unit=>unit.rarity==="Mythic").map(unit=>RAID_MACHINES.find(machine=>machine.id===unit.id)?.name??unit.name));
}

export function suggestedRaidMachine(team: RaidTeam, owned: ReadonlySet<string>, lineup:readonly string[] = [], mythic:ReadonlySet<string> = new Set()): string | null
{
    const known = new Set<string>(RAID_MACHINES.map(machine => machine.name));
    const preferred=recommendedRaidMachine(team);
    const crawlerSupport=mythic.has("Plagueburst Crawler")&&lineup.some(name=>mythic.has(name));
    const alternatives=preferred==="Plagueburst Crawler"&&!crawlerSupport
        ?["Biovore","Galatian",...(team.machine?.alternatives??[])]
        :[...(team.machine?.alternatives??[]),"Biovore"];
    return [preferred,...alternatives,...known]
        .find((name): name is string => !!name && known.has(name) && owned.has(name) && !team.excludedMachines?.includes(name)
            && (name!=="Plagueburst Crawler"||crawlerSupport)) ?? null;
}

export type RaidMachinePlan = {
    summary: string;
    actions: string[];
    caution: string;
    sourceUrl: string;
};

const raidMachineGuides: Record<(typeof RAID_MACHINES)[number]["name"], RaidMachinePlan> = {
    Biovore: {
        summary: "Use mines to damage the boss and, at Mythic rank, boost your Mythic attackers.",
        actions: [
            "Use Spore Mine Launcher (free) on a safe hex an enemy is likely to enter. Your allies can cross the mine safely, but doing so removes it.",
            "When Bio Minefield is ready, target the boss. With fewer than 3 mines it creates 3 beside the target; with 3 or more, the existing mines move toward it. A mine must hit to trigger the Mythic damage bonus."
        ],
        caution: "Keep mines off your melee team's route. On Rogal Dorn, do not place one in an active Gunners lane: a summon can trigger the area attack.",
        sourceUrl: "https://tacticus.wiki.gg/wiki/Biovore"
    },
    "Plagueburst Crawler": {
        summary: "Use the mortar to place contaminated hexes where Mythic attackers can stand.",
        actions: [
            "Use Plagueburst Mortar on or near the boss after it has moved. Its target and nearby hexes become contaminated; at Mythic rank, Mythic allies deal more damage while standing on those hexes.",
            "Use Entropy Cannons only on an enemy with reduced armour or inside a friendly Contagion aura. Bosses resist the armour reduction, so do not count on that condition by itself."
        ],
        caution: "Avoid contaminating the route your melee attackers need to reach the boss.",
        sourceUrl: "https://tacticus.wiki.gg/wiki/Plagueburst_Crawler"
    },
    Reanimator: {
        summary: "Mark Mechanical allies first, then heal them or give marked summons another action.",
        actions: [
            "Use Nanoscarab Repair Protocols (free) on your most important Mechanical attacker before the damage turns. The mark lasts for the battle and increases its health and healing.",
            "Use Reanimation Beam after marked summons have attacked for another action, or when marked allies need healing. It can revive one marked ally defeated before the Reanimator's next turn, unless that ally was overkilled."
        ],
        caution: "The beam only helps units already marked by the protocols.",
        sourceUrl: "https://tacticus.wiki.gg/wiki/Reanimator"
    },
    Galatian: {
        summary: "Deploy Galatian with Duty Eternal, then use its firing lane to punish enemies that move through it.",
        actions: [
            "When Duty Eternal is ready, spend 3 munitions to deploy Galatian on a safe hex with a shot at the boss. It cannot move afterward, and deployment commits the Machine of War for the rest of the battle.",
            "Once deployed and Macro Plasma Incinerator is ready, mark a line enemies are likely to cross. It triggers when an enemy finishes moving in the marked hexes, not just because the ability was cast."
        ],
        caution: "Do not place Galatian on a hex your melee attackers need beside the boss.",
        sourceUrl: "https://tacticus.wiki.gg/wiki/Galatian"
    },
    Forgefiend: {
        summary: "Use fire to control enemy movement; save the cannon for enemy summons.",
        actions: [
            "Use Daemonic Ordnance (free) to set the target hex and the two hexes behind it on fire. Aim across an enemy route, not your team's approach; enemies already on fire are hit immediately.",
            "Use Hades Autocannons on an enemy summon. It also hits other summons within 2 hexes, but cannot target the boss."
        ],
        caution: "Fire can block your own ground units.",
        sourceUrl: "https://tacticus.wiki.gg/wiki/Forgefiend"
    },
    "Z'Kar": {
        summary: "Summon Z'Kar beside a Psyker, then use fire or Psychic damage to set up his cannon.",
        actions: [
            "Use Aether Stride on an open hex beside a Psyker, with an enemy in range. Z'Kar attacks immediately, attacks again at the start of his next turn, then returns to the Machine of War.",
            "Use Infernal Cannon after your Psykers have dealt Psychic damage this turn, or against enemies already on fire. It hits every enemy meeting either condition, then sets the target hex on fire."
        ],
        caution: "Choose the summon hex before committing: Z'Kar is stationary while on the battlefield.",
        sourceUrl: "https://tacticus.wiki.gg/wiki/Z%27kar"
    },
    "Malleus Rocket Launcher": {
        summary: "Aim the delayed barrage where the boss will be next turn; use Guardsmen to add another body.",
        actions: [
            "Use Malleus Rocket Barrage on the boss's current hex after it has moved. The missiles land at the start of the Machine's next turn, so use it when the boss is likely to stay there. Astra Militarum allies near the target add damage.",
            "After its 2-round cooldown, use Forward Spotter beside a friendly unit to summon a Guardsman that acts immediately."
        ],
        caution: "The barrage is delayed; a boss that moves can leave the marked hex.",
        sourceUrl: "https://tacticus.wiki.gg/wiki/Malleus_Rocket_Launcher"
    },
    Rukkatrukk: {
        summary: "Use the main attack only when enough allies surround its target; trap a likely enemy route with the free mine.",
        actions: [
            "Use Squig Launchas on an enemy beside at least 1 Ork or 2 friendly units. It summons a Large Squig if the target is beside 2 Orks or 4 friendly units.",
            "Use Squig Mine (free) on a free hex enemies are likely to enter before the Rukkatrukk's next turn. It also marks nearby random hexes; your allies can cross a marked hex safely, but remove that mark."
        ],
        caution: "Check the number of allies beside the target before spending the primary ability.",
        sourceUrl: "https://tacticus.wiki.gg/wiki/Rukkatrukk"
    },
    "Storm Speeder": {
        summary: "Give your best ranged attacker Hailstrike before it shoots; use the main attack after an enemy has been hit.",
        actions: [
            "Use Hailstrike (free) on your strongest ranged attacker before it shoots or uses Overwatch. Each qualifying attack gets extra pierce and a Storm Speeder follow-up shot for 1 round.",
            "Use Death on the Wind only after an enemy has already been attacked this turn. Line up the target with other enemies behind it; the next Dark Angels attack against those targets deals extra damage."
        ],
        caution: "Hailstrike does not boost melee attacks.",
        sourceUrl: "https://tacticus.wiki.gg/wiki/Storm_Speeder"
    },
    "Tson'ji": {
        summary: "Mark enemies first for the missiles; use the rail rifle on a boss that is unlikely to move.",
        actions: [
            "Use Twin Smart Missile System after allies have marked enemies. It damages every marked enemy, then marks your chosen target for 2 rounds.",
            "Use Heavy Rail Rifle on the boss when ready. The shot lands at the start of Tson'ji's next turn; each hex the boss moves during the intervening enemy turn reduces its damage. Vehicles and Big Targets take extra damage."
        ],
        caution: "The rail rifle shot can be wasted if the boss moves before it resolves.",
        sourceUrl: "https://tacticus.wiki.gg/wiki/Tson%27ji"
    },
    Exorcist: {
        summary: "Buff a ranged attacker before it shoots enemies on fire; aim the delayed blast at a cluster.",
        actions: [
            "Use Thrice-Blessed Conflagration on an allied ranged attacker that can shoot enemies on fire. If you target an Adepta Sororitas ally, the bonus applies to all of its attacks. The Exorcist also fires along a straight line from an enemy beside that ally.",
            "Use Devastating Refrain on a hex occupied by the boss or a group of enemies likely to stay there. The blast resolves at the start of the Exorcist's next turn."
        ],
        caution: "The Refrain is delayed; enemies can move off its marked hexes.",
        sourceUrl: "https://tacticus.wiki.gg/wiki/Exorcist"
    }
};

export function raidMachinePlan(machine: string | null): RaidMachinePlan | null
{
    if (!machine) return null;
    const option = RAID_MACHINES.find(candidate => candidate.name === machine);
    return option ? raidMachineGuides[option.name] : null;
}
