import fs from "node:fs/promises";
import {progressionRarity} from "./domain/characterProgression";
import { allocateEquipment } from "./domain/equipment";
import { campaignProgress } from "./domain/campaigns";
import {latestRaidPowerByUnit,type RaidPowerEntry}from "./domain/raidPower";
import {recentRaidBoss} from "./domain/raidBossActivity";
import type {LegendaryEventProgress} from "./domain/legendaryEvents";
import { pathToFileURL } from "node:url";

type Ability = {
    id: string;
    level: number;
};

type UnitItem = {
    slotId: "Slot1" | "Slot2" | "Slot3";
    level: number;
    id: string;
    name?: string;
    rarity?: string;
};

type Unit = {
    id: string;
    name?: string;
    faction?: string;
    grandAlliance?: "Imperial" | "Xenos" | "Chaos";
    progressionIndex: number;
    rank: number;
    upgrades?: number[];
    xpLevel: number;
    abilities: Ability[];
    items: UnitItem[];
    shards?: number;
    mythicShards?: number;
};

export type PlayerResponse = {
    metaData: {
        configHash: string;
        lastUpdatedOn: number;
        scopes: string[];
    };
    player: {
        details: {
            name: string;
            powerLevel: number;
            userId?: string;
        };
        units: Unit[];
        progress?: { campaigns?: Array<{ id:string; name:string; type:"Standard"|"Mirror"|"Elite"|"EliteMirror"; battles:Array<{battleIndex:number;attemptsLeft:number;attemptsUsed:number;stars?:number;medals?:number;score?:number;completed?:boolean}> }>; legendaryEvents?:LegendaryEventProgress[] };
        inventory: {
            orbs?: Record<string,Array<{rarity:string;amount:number}>>;
            abilityBadges?: Record<string,Array<{rarity:string;amount:number;name?:string}>>;
            upgrades?: Array<{id:string;name?:string;amount:number}>;
            items: Array<{
                id: string;
                name?: string;
                level: number;
                amount: number;
            }>;
        };
    };
};

export type GuildRaidResponse={entries:Array<RaidPowerEntry&{encounterType?:string;type?:string;unitId?:string;remainingHp?:number;completedOn?:string|number}>};

type AbilityTarget = {
    active: string;
    passive: string;
    focus: string;
    confidence: string;
};

type EquipmentCompatibility = {
    characters: Record<string, Partial<Record<"Slot1" | "Slot2" | "Slot3", string[]>>>;
};

type EquipmentPreferences = {
    characters: Record<string, Partial<Record<"Slot1" | "Slot2" | "Slot3", string[]>>>;
};

type CharacterPriority = {
    priority: number;
    modes: string[];
    note: string;
};

type AbilityQueueRow = {
    character: string;
    faction: string;
    activeId: string;
    activeLevel: number;
    passiveId: string;
    passiveLevel: number;
    activeTo17: boolean;
    passiveTo17: boolean;
    accountPriority: number;
    focus: string;
    basis: string;
    communityActiveTarget: string;
    communityPassiveTarget: string;
    targetConfidence: string;
};

async function readJson<T>(path: string): Promise<T>
{

    return JSON.parse(await fs.readFile(path, "utf8")) as T;

}

function rarityFor(unit: Unit): string
{

    return progressionRarity(unit.progressionIndex) ?? "Unknown";

}

export async function buildPlayerReport(playerResponse: PlayerResponse, raidResponse: GuildRaidResponse = { entries: [] })
{

    const priorities = await readJson<Record<string, CharacterPriority>>("config/character_priorities.json");
    const targets = await readJson<Record<string, AbilityTarget>>("config/ability_targets.json");
    const compatibility = await readJson<EquipmentCompatibility>("config/equipment_compatibility.json");
    const preferences = await readJson<EquipmentPreferences>("config/equipment_preferences.json");
    const equipmentCatalog=await readJson<import("./domain/shops").ShopCatalog>("data/game/shops.json");
    const equipmentCharacters=await readJson<{sourceCommit:string;characters:import("./domain/equipmentCompatibility").EquipmentCharacter[]}>("data/game/equipment-characters.json");
    if(equipmentCharacters.sourceCommit!==equipmentCatalog.sourceCommit)throw new Error("Equipment source snapshots do not match.");
    const equipmentNames = await readJson<Record<string, string>>("config/equipment_names.json");

    const units = playerResponse.player.units;
    const raidEntries=Array.isArray(raidResponse?.entries)?raidResponse.entries:[];
    const raidPower=latestRaidPowerByUnit(raidEntries,playerResponse.player.details.userId);

    const abilityQueue: AbilityQueueRow[] = units
        .filter((unit) => unit.abilities.length >= 2)
        .map((unit) =>
        {

            const active = unit.abilities[0]!;
            const passive = unit.abilities[1]!;
            const target = targets[unit.name ?? ""];
            const priority = priorities[unit.name ?? ""]?.priority ?? 0;

            return {
                character: unit.name ?? unit.id,
                faction: unit.faction ?? "",
                activeId: active.id,
                activeLevel: active.level,
                passiveId: passive.id,
                passiveLevel: passive.level,
                activeTo17: active.level > 0 && active.level < 17,
                passiveTo17: passive.level > 0 && passive.level < 17,
                accountPriority: priority,
                focus: target?.focus ?? "Baseline / review",
                basis: target?.confidence ?? "User level-17 baseline",
                communityActiveTarget: target?.active ?? "Review",
                communityPassiveTarget: target?.passive ?? "Review",
                targetConfidence: target?.confidence ?? "baseline-only"
            };

        })
        .filter((row) => row.activeTo17 || row.passiveTo17)
        .sort((a, b) => b.accountPriority - a.accountPriority || a.character.localeCompare(b.character));

    const { legendaryUnderTier, equipNow, buyWatch, compatibilityUnknown } = allocateEquipment(
        units, playerResponse.player.inventory.items, priorities, compatibility, preferences, equipmentNames,equipmentCatalog.equipment,equipmentCharacters.characters
    );

    const individualAbilityUpgradesTo17 = abilityQueue.reduce(
        (sum, row) => sum + Number(row.activeTo17) + Number(row.passiveTo17),
        0
    );

    return {
        generatedAt: new Date().toISOString(),
        raidBossActivity: recentRaidBoss(raidEntries),
        source: {
            player: playerResponse.player.details.name,
            powerLevel: playerResponse.player.details.powerLevel,
            apiLastUpdatedOn: playerResponse.metaData.lastUpdatedOn,
            configHash: playerResponse.metaData.configHash
        },
        summary: {
            units: units.length,
            charactersWithAbilitiesBelow17: abilityQueue.length,
            individualAbilityUpgradesTo17,
            legendaryUnderTierSlots: legendaryUnderTier.length,
            unequippedItems: playerResponse.player.inventory.items.reduce((sum, item) => sum + item.amount, 0)
        },
        abilityQueue,
        roster: units.map((unit) => ({
            id: unit.id,
            name: unit.name ?? unit.id,
            faction: unit.faction ?? "",
            grandAlliance: unit.grandAlliance ?? "",
            rarity: rarityFor(unit),
            rank: unit.rank,
            upgrades: unit.upgrades,
            xpLevel: unit.xpLevel,
            ...(raidPower.has(unit.id)?{power:raidPower.get(unit.id)!}:{}),
            progressionIndex: unit.progressionIndex,
            shards: unit.shards ?? 0,
            mythicShards: unit.mythicShards ?? 0,
            abilities: unit.abilities,
            items: unit.items
        })),
        legendaryUnderTier,
        equipmentAllocation: {
            equipNow,
            buyWatch,
            compatibilityUnknown
        },
        campaignProgress: (playerResponse.player.progress?.campaigns ?? []).map((campaign) => ({
            id: campaign.id,
            name: campaign.name,
            type: campaign.type,
            ...campaignProgress(campaign),
            battles: campaign.battles
        })),
        legendaryEvents: playerResponse.player.progress?.legendaryEvents ?? [],
        upgradeInventory: playerResponse.player.inventory.upgrades,
        orbInventory: playerResponse.player.inventory.orbs ?? null,
        abilityBadges: playerResponse.player.inventory.abilityBadges ?? null,
        unequippedInventory: playerResponse.player.inventory.items
    };

}

async function main()
{

    const playerResponse = await readJson<PlayerResponse>("data/player.json");
    const raidResponse=await readJson<GuildRaidResponse>("data/guild-raid.json").catch(()=>({entries:[]}));
    const report = await buildPlayerReport(playerResponse, raidResponse);
    const equipNow = report.equipmentAllocation.equipNow;
    const buyWatch = report.equipmentAllocation.buyWatch;
    const compatibilityUnknown = report.equipmentAllocation.compatibilityUnknown;

    await fs.mkdir("output", { recursive: true });
    await fs.writeFile("output/upgrade-report.json.tmp", JSON.stringify(report, null, 2));
    await fs.rename("output/upgrade-report.json.tmp", "output/upgrade-report.json");

    console.log(`Player: ${report.source.player} | Power: ${report.source.powerLevel}`);
    console.log(`Units: ${report.summary.units}`);
    console.log(`Characters with abilities below 17: ${report.summary.charactersWithAbilitiesBelow17}`);
    console.log(`Individual ability upgrades needed to reach 17: ${report.summary.individualAbilityUpgradesTo17}`);
    console.log(`Equipment: ${equipNow.length} EQUIP NOW | ${buyWatch.length} BUY/WATCH | ${compatibilityUnknown.length} compatibility UNKNOWN`);
    console.log("\nEQUIP NOW");
    console.table(equipNow);
    console.log("\nBUY / WATCH");
    console.table(buyWatch);
    if (compatibilityUnknown.length)
    {

        console.log("\nCOMPATIBILITY UNKNOWN");
        console.table(compatibilityUnknown);

    }
    console.log(`Legendary under-tier equipment slots: ${report.summary.legendaryUnderTierSlots}`);
    console.log("Saved output/upgrade-report.json");

}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
{

    main().catch((error) =>
    {

        console.error(error);
        process.exitCode = 1;

    });

}
