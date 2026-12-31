import assert from "node:assert/strict";
import test from "node:test";
import {createElement} from "react";
import {JSDOM} from "jsdom";
import EquipmentTable from "../app/equipment/EquipmentTable";
import {buildEquipmentPlan} from "../app/lib/equipmentPlan";
import type {Report} from "../app/lib/report";
import type {ShopCatalog} from "../src/domain/shops";
import type {CatalogCharacter} from "../app/lib/catalog";
import catalogData from "../data/character_catalog.json";
import {WAR_PLAN_STORAGE_KEY} from "../src/domain/warBadgeTargets";
import shopsData from "../data/game/shops.json";
import equipmentCharacters from "../data/game/equipment-characters.json";
import {GearTransferTable,type ReallocationProps} from "../app/reallocation/ReallocationPlanner";
import GearTransferSource from "../app/components/GearTransferSource";
import InventoryRefinements from "../app/equipment/InventoryRefinements";
import ShopShoppingList from "../app/equipment/ShopShoppingList";
import CharacterEquipment from "../app/characters/[id]/CharacterEquipment";
const transferContext:ReallocationProps={units:[],targets:[],characters:[],equipment:{},raidNames:[],raidOptions:[],campaignNames:[],campaignUnknown:[],focus:{},defenseTeams:[],offenseTeams:[]};

const catalog=catalogData as {characters:CatalogCharacter[]};
const shops=shopsData as ShopCatalog;
function unit(name:string,id:string,itemName:string,faction?:string):Report["roster"][number]{
 const meta=catalog.characters.find(row=>row.name===name)!;
 return {id:meta.id,name,faction:faction??meta.faction,grandAlliance:"Imperial",rarity:"Legendary",rank:12,xpLevel:36,progressionIndex:12,shards:0,mythicShards:0,abilities:[],items:id?[{id,name:itemName,rarity:id.includes("_L")?"Legendary":"Epic",slotId:id.includes("Defensive")?"Slot2":"Slot1",level:1}]:[]};
}

test("equipment task tabs isolate actions, preserve collapse state and expose shared readiness and purchase routes",async suite=>{
 const dom=new JSDOM("<!doctype html><html><body></body></html>",{url:"http://localhost/"});
 const descriptors=new Map<string,PropertyDescriptor|undefined>();
 for(const key of ["window","self","document","navigator","HTMLElement","Node","Event","MutationObserver","localStorage"]){descriptors.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{configurable:true,value:dom.window[key as keyof typeof dom.window]});}
 const {render,fireEvent,cleanup,act,within}=await import("@testing-library/react");
 suite.after(async()=>{await act(async()=>{cleanup();});dom.window.close();for(const [key,descriptor] of descriptors){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else Reflect.deleteProperty(globalThis,key);}});
 const report:Report={generatedAt:"2026-10-06T00:00:00Z",source:{player:"TEST",powerLevel:52},summary:{units:5,charactersWithAbilitiesBelow17:0,individualAbilityUpgradesTo17:0,legendaryUnderTierSlots:2},abilityQueue:[],roster:[unit("Trajann","I_Crit_E001","Old Knife"),unit("Kariyan","I_Crit_E001","Other Knife"),unit("Exitor-Rho","I_Defensive_L003","Grand Plated Greaves","AdeptusMechanicus"),unit("Tyrith","I_Crit_E010","Adorned Ceremonial Knife"),unit("Aleph-Null","","")],unequippedInventory:[{id:"I_Crit_L001",amount:1,level:1},{id:"I_Defensive_L004",amount:1,level:1}],equipmentAllocation:{equipNow:[{character:"Trajann",characterId:catalog.characters.find(row=>row.name==="Trajann")!.id,slotId:"Slot1",currentItem:"Old Knife",currentRarity:"Epic",currentLevel:1,accountPriority:100,recommendedItemId:"I_Crit_L001",recommendedItem:"Grand Combat Knife"}],buyWatch:[],compatibilityUnknown:[]}};
 const {rows}=buildEquipmentPlan(report,catalog,shops);
 const raidPlan=buildEquipmentPlan(report,catalog,shops,new Set(["Kariyan"]));
 assert.deepEqual(raidPlan.tieredSlots.filter(slot=>slot.allocatedItemId==="I_Crit_L001").map(slot=>slot.character),["Kariyan"]);
 assert.equal(rows.length,5);
 assert.equal(rows.find(row=>row.character==="Exitor-Rho")!.slots.find(slot=>slot.state==="EQUIP NOW")!.allocatedItemId,"I_Defensive_L004");
 const view=render(createElement(EquipmentTable,{transferContext:{...transferContext,raidNames:["Trajann","Kariyan","Exitor-Rho","Tyrith","Aleph-Null"]},inventory:report.unequippedInventory,rows}));
 const tasks=within(view.getByRole("tablist",{name:"Equipment tasks"}));
 assert.deepEqual(tasks.getAllByRole("tab").map(tab=>tab.textContent),["Equip now","Transfers","Refine","Shop upgrades"]);
 assert.equal(view.getAllByRole("tabpanel").length,1);
 fireEvent.keyDown(tasks.getByRole("tab",{name:"Equip now"}),{key:"End"});
 assert.equal(tasks.getByRole("tab",{name:"Shop upgrades"}).getAttribute("aria-selected"),"true");
 fireEvent.keyDown(tasks.getByRole("tab",{name:"Shop upgrades"}),{key:"Home"});
 const ready=within(view.getByRole("region",{name:"Equip now"}));
 assert.ok(ready.getByText("Minimize"));
 assert.match(ready.getByRole("table").textContent!,/Trajann.*Grand Combat Knife/s);
 assert.match(ready.getByRole("table").textContent!,/Exitor-Rho.*Grand Mantle/s);
 assert.doesNotMatch(ready.getByRole("table").textContent!,/Kariyan/);
 assert.ok(ready.getAllByText("Slot 1").length);
 assert.ok(ready.getAllByText("Slot 2").length);
 fireEvent.click(ready.getByRole("button",{name:/Equip now/}));
 assert.equal((ready.queryByRole("table"))===null,true);
 assert.equal((view.queryByRole("region",{name:"Shop upgrade opportunities"}))===null,true);
 fireEvent.click(view.getByRole("tab",{name:"Shop upgrades"}));
 assert.ok(within(view.getByRole("region",{name:"Shop upgrade opportunities"})).getByRole("table").querySelectorAll("tbody").length);
 assert.equal((view.queryByRole("button",{name:"Characters"}))===null,true);
 assert.equal((view.queryByRole("button",{name:"Item needs"}))===null,true);
 const shop=within(view.getByRole("region",{name:"Shop upgrade opportunities"}));
 assert.ok(shop.getByText("Grand Ceremonial Knife"));
 assert.equal(shop.queryByRole("link",{name:"Grand Ceremonial Knife"}),null);
 assert.match(shop.getByRole("row",{name:/Grand Ceremonial Knife/}).textContent!,/715 Crusade Credits/);
 assert.equal(shop.getByRole("table").querySelectorAll(".gearRarity").length,0);
 assert.ok(shop.getByRole("img",{name:"Tyrith"}));
 assert.ok(shop.getByText(/Item selected at random/));
 fireEvent.click(view.getByRole("tab",{name:"Equip now"}));
 assert.equal((ready.queryByRole("table"))===null,true);
 fireEvent.click(ready.getByRole("button",{name:/Equip now/}));
 fireEvent.change(view.getByLabelText("Search equipment upgrades"),{target:{value:"Grand Plated Greaves"}});
 assert.match(ready.getByRole("table").textContent!,/Exitor-Rho/);
 fireEvent.change(view.getByLabelText("Search equipment upgrades"),{target:{value:"no equipment"}});
 assert.equal((ready.queryByRole("table"))===null,true);
 // Include a second ready tier in a team scope that previously bypassed filtering.
 const mixed=rows.map(row=>({...row,slots:row.slots.map(slot=>slot.character==="Trajann"&&slot.state==="EQUIP NOW"
  ?{...slot,itemRarity:"Epic" as const,allocatedItemId:"I_Crit_E001",acquisition:[{...slot.acquisition[0]!,id:"I_Crit_E001",name:"Epic knife"}]}:slot)}));
 view.rerender(createElement(EquipmentTable,{key:"rarity",transferContext:{...transferContext,raidNames:["Trajann","Exitor-Rho"]},inventory:report.unequippedInventory,rows:mixed}));
 const filter=within(view.getByRole("group",{name:"Gear rarity"}));
 const readyText=()=>within(view.getByRole("region",{name:"Equip now"})).getByRole("table").textContent!;
 fireEvent.click(filter.getByRole("button",{name:/Epic/}));
 assert.match(readyText(),/Trajann.*Epic knife.*Epic/s);
 assert.doesNotMatch(readyText(),/Exitor-Rho/);
 fireEvent.click(filter.getByRole("button",{name:/Legendary/}));
 assert.match(readyText(),/Exitor-Rho.*Grand Mantle.*Legendary/s);
 assert.doesNotMatch(readyText(),/Trajann/);
 fireEvent.click(filter.getByRole("button",{name:/All/}));
 assert.match(readyText(),/Trajann/);
 assert.match(readyText(),/Exitor-Rho/);
 view.rerender(createElement(EquipmentTable,{transferContext:{...transferContext,raidNames:["Kariyan"],defenseTeams:[{name:"Defense",used:1,members:[{name:"Trajann"}]}],offenseTeams:[{name:"Offense",used:1,members:[{name:"Exitor-Rho"}]}]},inventory:report.unequippedInventory,key:"raid-first",rows:raidPlan.rows}));
 assert.equal((view.getByLabelText("Equipment upgrade focus") as HTMLSelectElement).value,"raid");
 const currentReady=()=>within(view.getByRole("region",{name:"Equip now"}));
 assert.match(currentReady().getByRole("table").textContent!,/Kariyan/);
 assert.doesNotMatch(currentReady().getByRole("table").textContent!,/Exitor-Rho/);
 fireEvent.change(view.getByLabelText("Equipment upgrade focus"),{target:{value:"teams"}});
 assert.match(currentReady().getByRole("table").textContent!,/Kariyan.*Exitor-Rho/s);
 fireEvent.change(view.getByLabelText("Search equipment upgrades"),{target:{value:"Kariyan"}});
 assert.doesNotMatch(currentReady().getByRole("table").textContent!,/Exitor-Rho/);
 assert.equal((view.queryByRole("button",{name:/outside this focus/}))===null,true);
 fireEvent.change(view.getByLabelText("Search equipment upgrades"),{target:{value:"no such equipment"}});
 assert.equal((currentReady().queryByRole("table"))===null,true);
 assert.equal((view.queryByRole("button",{name:/outside this focus/}))===null,true);
 fireEvent.change(view.getByLabelText("Search equipment upgrades"),{target:{value:""}});
 localStorage.setItem(WAR_PLAN_STORAGE_KEY,JSON.stringify({offense:["Offense"],offenseTiers:Array(10).fill("gold")}));
 fireEvent.focus(window);
 assert.match(currentReady().getByRole("table").textContent!,/War.*Gold target/s);
 const nubari = equipmentCharacters.characters.find(character => character.name === "Nubari")!;
 const booster = "I_Booster_Crit_E001";
 const armor = "I_Defensive_E003";
 const nubariRoster = [
  {...unit("Bellator",booster,"Booster"),id:nubari.id,name:nubari.name,rarity:"Epic",items:[{id:booster,level:1,slotId:"Slot3"},{id:armor,level:1,slotId:"Slot2"}]},
  {...unit("Bellator",booster,"Booster"),items:[{id:booster,level:9,slotId:"Slot3"},{id:armor,level:9,slotId:"Slot2"}]},
  {...unit("Incisus",booster,"Booster"),items:[{id:booster,level:9,slotId:"Slot3"}]},
  {...unit("Tyrith",booster,"Booster"),items:[{id:booster,level:6,slotId:"Slot3"}]},
  {...unit("Trajann",booster,"Booster"),items:[{id:booster,level:1,slotId:"Slot3"}]},
  {...unit("Kut",armor,"Armor"),items:[{id:armor,level:5,slotId:"Slot2"},{id:armor,level:6,slotId:"Slot3"}]},
 ];
 view.rerender(createElement(EquipmentTable,{key:"specific",transferContext:{
  ...transferContext,units:nubariRoster,characters:equipmentCharacters.characters,equipment:shops.equipment,
  raidNames:["Bellator"],campaignUnknown:["Bellator"],planningPreferences:{version:1,modes:["raid","campaign","war"],characters:[]},
 },rows:[],inventory:[]}));
 fireEvent.change(view.getByLabelText("Equipment upgrade focus"),{target:{value:"character"}});
 fireEvent.change(view.getByRole("searchbox",{name:"Search owned characters"}),{target:{value:"nub"}});
 fireEvent.click(view.getByRole("button",{name:/Nubari/}));
 const nubariGear=within(view.getByRole("region",{name:"Nubari equipment upgrades"}));
 const boosterToggle=nubariGear.getByRole("button",{name:/Slot 3.*Master-Crafted Frag Grenades.*Epic.*Level 1.*3 swap options/s});
 const armorToggle=nubariGear.getByRole("button",{name:/Slot 2.*Adorned Plated Greaves.*Epic.*Level 1.*3 swap options/s});
 assert.equal(boosterToggle.getAttribute("aria-expanded"),"false");
 assert.equal(armorToggle.getAttribute("aria-expanded"),"false");
 assert.equal(nubariGear.queryByRole("table"),null);
 fireEvent.click(boosterToggle);
 assert.equal(boosterToggle.getAttribute("aria-expanded"),"true");
 assert.equal(armorToggle.getAttribute("aria-expanded"),"false");
 const boosterSwaps=within(view.getByRole("table",{name:`Swap options for ${shops.equipment[booster]!.name}`}));
 const [,raidDonor,bestDonor,benchDonor]=boosterSwaps.getAllByRole("row");
 assert.match(raidDonor!.textContent!,/Bellator.*Level 9.*Priority 1 · Guild Raid.*Not Recommended/s);
 assert.match(raidDonor!.textContent!,/Campaign progress unknown/);
 assert.doesNotMatch(raidDonor!.textContent!,/Priority 2|Unfinished campaigns/);
 assert.ok(raidDonor!.classList.contains("gearSwapCaution"));
 assert.ok(!raidDonor!.classList.contains("gearSwapRecommended"));
 assert.match(bestDonor!.textContent!,/Incisus.*Level 9.*No active priority.*Recommended/s);
 assert.doesNotMatch(bestDonor!.textContent!,/Not Recommended/);
 assert.ok(bestDonor!.classList.contains("gearSwapRecommended"));
 assert.match(benchDonor!.textContent!,/Tyrith.*Level 6.*No active priority/s);
 assert.doesNotMatch(benchDonor!.textContent!,/Recommended/);
 assert.ok(!benchDonor!.classList.contains("gearSwapRecommended"));
 assert.equal(boosterSwaps.getAllByRole("row").length,4);
 assert.equal(boosterSwaps.queryByText(/^Slot \d$/),null);
 fireEvent.click(armorToggle);
 const armorSwaps=within(view.getByRole("table",{name:`Swap options for ${shops.equipment[armor]!.name}`}));
 const [,protectedArmor,differentSlot,sameSlot]=armorSwaps.getAllByRole("row");
 assert.match(protectedArmor!.textContent!,/Bellator.*Level 9.*Not Recommended/s);
 assert.match(differentSlot!.textContent!,/Kut.*Slot 3.*Level 6.*No active priority.*Recommended/s);
 assert.ok(differentSlot!.classList.contains("gearSwapRecommended"));
 assert.match(sameSlot!.textContent!,/Kut.*Level 5/s);
 assert.doesNotMatch(sameSlot!.textContent!,/Recommended/);
 assert.doesNotMatch(sameSlot!.textContent!,/Slot \d/);
 assert.match(view.getByRole("heading",{name:/Slot 2.*Adorned Plated Greaves/}).textContent!,/Slot 2/);
 fireEvent.click(boosterToggle);
 assert.equal(boosterToggle.getAttribute("aria-expanded"),"false");
 assert.equal(armorToggle.getAttribute("aria-expanded"),"true");
 assert.equal(nubariGear.getAllByRole("table").length,1);
 // Equipped sources use the same global reservations, rather than listing arbitrary holders.
 localStorage.removeItem(WAR_PLAN_STORAGE_KEY);
 const transferReport={...report,roster:[unit("Bellator","I_Crit_E001","Old Knife"),unit("Maladus","I_Crit_L001","Grand Combat Knife")],unequippedInventory:[]};
 const transferPlan=buildEquipmentPlan(transferReport,catalog,shops,new Set(["Bellator"]));
 const liveContext:ReallocationProps={...transferContext,units:transferReport.roster,characters:catalog.characters,equipment:shops.equipment,raidNames:["Bellator"],targets:[{character:"Bellator",characterId:transferReport.roster[0]!.id,slotId:"Slot1",itemId:"I_Crit_L001",minimumLevel:1,inventoryReady:false}]};
 view.rerender(createElement(EquipmentTable,{key:"transfers",transferContext:liveContext,inventory:transferReport.unequippedInventory,rows:transferPlan.rows}));
 fireEvent.click(view.getByRole("tab",{name:"Transfers"}));
 const transferRegion=within(view.getByRole("region",{name:"Suggested gear transfers"}));
 assert.ok(transferRegion.getByText("Maladus"));
 assert.ok(transferRegion.getByText("Bellator"));
 assert.equal((transferRegion.queryByRole("table"))===null,true);
 assert.equal(transferRegion.getAllByText("Slot 1").length,2);
 const replacement=within(transferRegion.getByRole("group",{name:"Replace equipment in Slot 1"}));
 assert.ok(replacement.getByText("Advanced Combat Knife"));
 assert.ok(replacement.getByText("Grand Combat Knife"));
 assert.equal((view.queryByRole("region",{name:"Level up gear"}))===null,true);
 fireEvent.change(view.getByLabelText("Search equipment upgrades"),{target:{value:"missing"}});
 assert.ok(view.getByText("No gear transfers recommended."));
 fireEvent.change(view.getByLabelText("Search equipment upgrades"),{target:{value:"Maladus"}});
 assert.ok(view.getByRole("region",{name:"Suggested gear transfers"}));
 fireEvent.change(view.getByLabelText("Search equipment upgrades"),{target:{value:"Advanced Combat Knife"}});
 assert.ok(view.getByRole("region",{name:"Suggested gear transfers"}));
 fireEvent.change(view.getByLabelText("Search equipment upgrades"),{target:{value:"Slot 3"}});
 assert.ok(view.getByText("No gear transfers recommended."));
 fireEvent.change(view.getByLabelText("Search equipment upgrades"),{target:{value:"Slot 1"}});
 assert.ok(view.getByRole("region",{name:"Suggested gear transfers"}));
 view.rerender(createElement(GearTransferSource,{context:liveContext,characterId:transferReport.roster[0]!.id,slotId:"Slot1",children:"Buy replacement"}));
 assert.ok(view.getAllByText(/Maladus/).length);
 assert.equal((view.queryByText("Buy replacement"))===null,true);
 view.rerender(createElement(GearTransferSource,{context:{...liveContext,raidNames:[...liveContext.raidNames,"Maladus"]},characterId:transferReport.roster[0]!.id,slotId:"Slot1",children:"Buy replacement"}));
 assert.ok(view.getByText("Buy replacement"));
 view.rerender(createElement(GearTransferTable,{transfers:[{character:"Donor",characterId:"donor",slotId:"Slot3",itemId:"new",itemName:"Better item",level:7,reason:"No active role",recipient:"Recipient",recipientId:"recipient",recipientSlot:"Slot2",replacesId:"old",replacesName:"Old item",replacesLevel:3,role:"Selected Raid team"}]}));
 const route=within(view.getByRole("group",{name:"Transfer from Donor to Recipient"}));
 assert.ok(route.getByText("Slot 3"));assert.ok(route.getByText("Slot 2"));
 const swap=within(view.getByRole("group",{name:"Replace equipment in Slot 2"}));
 assert.match(swap.getByText("Old item").closest("div")!.textContent!,/Replace.*Old item.*Level 3/);
 assert.match(swap.getByText("Better item").closest("div")!.textContent!,/With.*Better item.*Level 7/);
 // One item row for multiple recipients; names/replacements stay collapsed.
 const shopSlot={character:"Mataneo",characterId:"bloodMataneo",slotId:"Slot2",currentItem:"Old armour",currentLevel:2};
 view.rerender(createElement(ShopShoppingList,{items:[{id:"I_Defensive_L002",name:"Artificer MK X Pauldron",members:[{slot:shopSlot},{slot:{...shopSlot,slotId:"Slot3"}},{slot:{...shopSlot,character:"Lucien",characterId:"bloodLucien"}}],offers:[{id:"pool",shop:"Test shop",match:"pool",rotation:"Daily (UTC)",price:"100 War Credits",access:"eligible",adRefresh:false},{id:"duplicate",shop:"Test shop",match:"pool",rotation:"Daily (UTC)",price:"100 War Credits",access:"eligible",adRefresh:false},{id:"other",shop:"Another shop",match:"exact",rotation:"Monday (UTC)",price:"200 War Credits",access:"unknown",adRefresh:false}]}]}));
 const table=within(view.getByRole("table",{name:"Shop upgrades"}));
 const row=table.getByRole("row",{name:/Artificer MK X Pauldron/});
 assert.equal(within(row).queryByRole("button"),null);
 assert.deepEqual(within(row).getAllByRole("cell").slice(0,4).map(cell=>cell.textContent),["2, 3","Artificer MK X Pauldron","3",""]);
 assert.deepEqual(within(row).getAllByRole("img").map(img=>img.getAttribute("alt")),["Mataneo","Lucien"]);
 assert.match(row.textContent!,/Test shop\*.*100 War Credits/);
 assert.ok(view.getByText(/Item selected at random/));
 assert.equal(view.getAllByText(/Daily \(UTC\)/).length,1);
 assert.ok(within(row).getByTitle("Mataneo · Slot 2 · Slot 3"));
 assert.match(row.textContent!,/Another shop.*200 War Credits/);
 assert.doesNotMatch(row.textContent!,/Daily|Monday/);
 assert.equal(view.queryByText(/Choose one item per slot/),null);
 const unsorted=[["Zephyr","Slot1"],["Alpha","Slot3"],["Beta","Slot1"],["Delta","Slot2"]].map(([name,slotId])=>({
  id:name!,name:name!,offers:[],members:[{slot:{...shopSlot,slotId:slotId!}}]
 }));
 view.rerender(createElement(ShopShoppingList,{items:unsorted}));
 const names=()=>table.getAllByRole("row").slice(1).map(tr=>within(tr).getAllByRole("cell")[1]!.textContent);
 assert.deepEqual(names(),["Beta","Zephyr","Delta","Alpha"]);
 fireEvent.click(table.getByRole("button",{name:"Item"}));
 assert.deepEqual(names(),["Alpha","Beta","Delta","Zephyr"]);
 fireEvent.click(table.getByRole("button",{name:"Item"}));
 assert.deepEqual(names(),["Zephyr","Delta","Beta","Alpha"]);
 fireEvent.click(table.getByRole("button",{name:"Slot"}));
 assert.deepEqual(names(),["Beta","Zephyr","Delta","Alpha"]);
 view.rerender(createElement(ShopShoppingList,{items:[]}));
 assert.ok(view.getByText(/No matching shop upgrades/));
 const mixedShop=rows.map(row=>row.character!=="Tyrith"?row:{...row,slots:row.slots.filter(slot=>slot.itemRarity==="Legendary").flatMap(slot=>[
  slot,{...slot,itemRarity:"Epic" as const,currentRarity:"Rare",acquisition:slot.acquisition.map(source=>({...source,id:"I_Crit_E010",name:"Epic test knife"}))}
 ])});
 view.rerender(createElement(EquipmentTable,{key:"shop-tiers",initialTab:"shop",transferContext,inventory:report.unequippedInventory,rows:mixedShop}));
 fireEvent.change(view.getByLabelText("Equipment upgrade focus"),{target:{value:"all"}});
 const tiers=view.getByRole("combobox",{name:"Item rarity"}) as HTMLSelectElement;
 assert.equal(tiers.value,"");
 assert.ok(view.getByRole("row",{name:/Epic test knife/}));
 assert.ok(view.getByRole("row",{name:/Grand Ceremonial Knife/}));
 assert.ok(within(tiers).getByRole("option",{name:"Uncommon (0)"}));
 fireEvent.change(tiers,{target:{value:"Uncommon"}});
 assert.ok(view.getByText(/No Uncommon upgrades/));
 fireEvent.click(view.getByRole("button",{name:"Show all rarities"}));
 assert.equal(tiers.value,"");
 fireEvent.change(tiers,{target:{value:"Epic"}});
 assert.ok(view.getByRole("row",{name:/Epic test knife/}));
 assert.equal(view.queryByRole("row",{name:/Grand Ceremonial Knife/}),null);
 for(const [rarity,powerLevel] of [["Uncommon",10],["Rare",20],["Epic",30],["Legendary",52]] as const){
  const starter={...report,source:{...report.source,powerLevel},roster:[{...unit("Tyrith","",""),rarity,items:[{id:"I_Crit_C010",name:"Knife",rarity:"Common",level:1,slotId:"Slot1"}]}],unequippedInventory:[],equipmentAllocation:{equipNow:[],buyWatch:[],compatibilityUnknown:[]}};
  const plan=buildEquipmentPlan(starter,catalog,shops);
  view.rerender(createElement(EquipmentTable,{key:rarity,initialTab:"shop",transferContext,inventory:[],rows:plan.rows}));
  fireEvent.change(view.getByLabelText("Equipment upgrade focus"),{target:{value:"all"}});
  const choice=view.getByRole("combobox",{name:"Item rarity"});
  fireEvent.change(choice,{target:{value:rarity}});
  const target=plan.rows[0]!.slots.find(slot=>slot.itemRarity===rarity);
  assert.ok(target,rarity);
  assert.ok(view.getByText(target.acquisition[0]!.name));
 }
 // A compatible Legendary character with Epic greaves really does get the Pauldron.
 const pauldronReport={...report,roster:[unit("Mataneo","I_Defensive_E003","Adorned Plated Greaves","BloodAngels")],unequippedInventory:[],equipmentAllocation:{equipNow:[],buyWatch:[],compatibilityUnknown:[]}};
 const pauldronPlan=buildEquipmentPlan(pauldronReport,catalog,shops,new Set(["Mataneo"]));
 assert.ok(pauldronPlan.rows[0]!.slots.some(slot=>slot.acquisition.some(source=>source.id==="I_Defensive_L002")));
 view.rerender(createElement(EquipmentTable,{key:"pauldron",transferContext:{...transferContext,raidNames:["Mataneo"]},inventory:pauldronReport.unequippedInventory,rows:pauldronPlan.rows}));
 fireEvent.click(view.getByRole("tab",{name:"Shop upgrades"}));
 assert.ok(view.getByText("Artificer MK X Pauldron"));
 assert.equal(view.queryByRole("link",{name:"Artificer MK X Pauldron"}),null);
 const equippedPlan=buildEquipmentPlan({...pauldronReport,roster:[unit("Mataneo","I_Defensive_L002","Artificer MK X Pauldron","BloodAngels")]},catalog,shops);
 assert.equal(equippedPlan.rows[0]!.slots.some(slot=>slot.acquisition.some(source=>source.id==="I_Defensive_L002")),false);
 const haloSlots=[{character:"Azrael",characterId:"darkAzrael",slotId:"Slot2",minimumLevel:4,currentItem:"Advanced Force Field",currentLevel:5,allocatedItemId:"I_Block_E004",acquisition:[{id:"I_Block_E004",name:"Master-Crafted Iron Halo"}]},{character:"Baldr",characterId:"spaceBaldr",slotId:"Slot2",minimumLevel:5,currentItem:"Advanced Force Field",currentLevel:7,allocatedItemId:"I_Block_E004",acquisition:[{id:"I_Block_E004",name:"Master-Crafted Iron Halo"}]}];
 view.rerender(createElement(InventoryRefinements,{slots:haloSlots,inventory:[{id:"I_Block_E004",level:1,amount:9}]}));
 const refinement=within(view.getByRole("region",{name:"Refine inventory"}));
 const refineRow=refinement.getByRole("row",{name:/Master-Crafted Iron Halo/});
 assert.deepEqual(within(refineRow).getAllByRole("cell").slice(2).map(cell=>cell.textContent),["2","","9"]);
 assert.ok(refinement.getByRole("img",{name:"Azrael"}));assert.ok(refinement.getByRole("img",{name:"Baldr"}));
 assert.ok(refinement.getByTitle("9 at level 1"));

 const vindicta={...unit("Vindicta","I_Crit_L001","Grand Combat Knife")};
 const completedGear=buildEquipmentPlan({...report,roster:[vindicta],unequippedInventory:[],equipmentAllocation:{equipNow:[],buyWatch:[],compatibilityUnknown:[]}},catalog,shops);
 assert.equal(completedGear.rows[0]!.slots.length,0);
 view.rerender(createElement(CharacterEquipment,{unit:vindicta,slots:completedGear.rows[0]!.slots,shops,powerLevel:52}));
 assert.ok(view.getByText("At the Legendary rarity target; no higher-rarity upgrade is shown."));
 assert.equal((view.queryByText("No verified replacement target. Current gear or compatibility may need review."))===null,true);

});
