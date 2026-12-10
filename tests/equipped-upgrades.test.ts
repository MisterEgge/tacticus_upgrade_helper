import assert from "node:assert/strict";
import test from "node:test";
import characters from "../data/game/equipment-characters.json";
import shops from "../data/game/shops.json";
import {equipmentCompatibility, type EquipmentDefinition} from "../src/domain/equipmentCompatibility";
import {equippedUpgrades} from "../src/domain/equippedUpgrades";

test("equipped upgrades check compatibility and rarity for every catalog character and equipment type", () => {
    const equipment: Record<string, EquipmentDefinition> = shops.equipment;
    for (const character of characters.characters) {
        for (const type of character.equipment) {
            const matching = Object.entries(equipment).filter(([, item]) => item.type === type);
            if (!matching.length) continue;
            const compatible = matching.find(([, item]) => equipmentCompatibility(item, character) === "compatible");
            const [id, definition] = compatible ?? matching[0]!;
            const current = {id, level: 1, slotId: "Slot1"};
            const recipient = {...character, rarity: definition.rarity, items: [current]};
            const donors = [2, 3, 1].map(level => ({
                id: `donor-${level}`, name: `Donor ${level}`, rarity: definition.rarity, items: [{...current, level}],
            }));
            const options = (unit: typeof recipient, units: typeof donors) =>
                equippedUpgrades(unit, character, units, equipment)[0]!.candidates.map(candidate => candidate.item.level);
            assert.deepEqual(options(recipient, donors), compatible ? [3, 2] : [], `${character.name} ${type}`);
            assert.deepEqual(options(recipient, [donors[0]!]), compatible ? [2] : []);
            assert.deepEqual(options({...recipient, rarity: "Unknown"}, donors), []);
        }
    }
});

test("Nubari can use a stronger booster of a different rarity within his cap", () => {
    const character = characters.characters.find(entry => entry.name === "Nubari")!;
    const recipient = {...character, rarity: "Legendary", items: [{id: "I_Booster_Crit_E001", level: 1, slotId: "Slot3"}]};
    const donor = {...recipient, id: "donor", items: [
        {id: "I_Booster_Crit_L001", level: 1, slotId: "Slot3"},
        {id: "I_Booster_Crit_M001", level: 5, slotId: "Slot3"},
        {id: "I_Booster_Crit_L002", level: 9, slotId: "Slot3"},
        {id: "I_Booster_Crit_R001", level: 1, slotId: "Slot3"},
    ]};
    const options = equippedUpgrades(recipient, character, [donor], shops.equipment);
    assert.deepEqual(options[0]!.candidates.map(({item}) => item.id), ["I_Booster_Crit_L001"]);
});
