import {equipmentCompatibility, equipmentStatsAtLevel, type EquipmentCharacter, type EquipmentDefinition, type EquipmentStats} from "./equipmentCompatibility";
import {equipmentReplacementMinimumLevel} from "./equipmentOptions";
import type {ReallocationUnit} from "./legendaryReallocation";

const rarities = ["Common", "Uncommon", "Rare", "Epic", "Legendary", "Mythic"];

export function equippedUpgrades(
    recipient: ReallocationUnit,
    character: EquipmentCharacter | undefined,
    units: readonly ReallocationUnit[],
    equipment: Record<string, EquipmentDefinition>,
) {
    const cap = rarities.indexOf(recipient.rarity);
    const blockBooster = recipient.items.find(item => equipment[item.id]?.type === "I_Booster_Block");

    return recipient.items.map(current => {
        const equipped = equipment[current.id];
        const currentStats = equipmentStatsAtLevel(equipped, current.level);
        const candidates = !character || !equipped ? [] : units.flatMap(donor => {
            if (donor.id === recipient.id) return [];
            return donor.items.flatMap(item => {
                const definition = equipment[item.id];
                const tier = rarities.indexOf(definition?.rarity ?? "");
                if (!definition || definition.type !== equipped.type || tier < 0 || tier > cap
                    || !Number.isInteger(item.level) || item.level < 1
                    || equipmentCompatibility(definition, character) !== "compatible") return [];

                let improves: boolean;
                if (item.id === current.id) {
                    improves = item.level > current.level;
                } else if (equipped.type === "I_Block"
                    && (definition.baseStats?.blockChance ?? 0) > (equipped.baseStats?.blockChance ?? 0)) {
                    const minimum = equipmentReplacementMinimumLevel(current, item.id, equipment, blockBooster);
                    improves = minimum !== null && item.level >= minimum;
                } else {
                    const stats = equipmentStatsAtLevel(definition, item.level);
                    improves = Boolean(currentStats && stats && improvesStats(currentStats, stats));
                }
                return improves ? [{donor, item, definition}] : [];
            });
        }).sort((a, b) => b.item.level - a.item.level || a.donor.name.localeCompare(b.donor.name) || a.item.slotId.localeCompare(b.item.slotId));
        return {current, equipped, candidates};
    });
}

function improvesStats(current: EquipmentStats, candidate: EquipmentStats) {
    const keys = [...new Set([...Object.keys(current), ...Object.keys(candidate)])] as (keyof EquipmentStats)[];
    return keys.every(key => (candidate[key] ?? 0) >= (current[key] ?? 0))
        && keys.some(key => (candidate[key] ?? 0) > (current[key] ?? 0));
}
