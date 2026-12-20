import {getWarGearTeams} from "./warLineups";
import {selectedRaidRoadmap} from "../../src/domain/raidRoadmap";
import {nextRoadmapTargets} from "../../src/domain/laviscusRoadmap";
import {warGearStatus,type WarGearCap} from "../../src/domain/warGear";
import {warTierAbilityCap,warTierMinimumRank,warTierProgressionMet} from "../../src/domain/warReadiness";
import {RANK_NAMES} from "../../src/domain/ranks";
import {getShopCatalog} from "./shops";
import {getCharacterCatalog,getAbilityBreakpoints} from "./catalog";
import {getAccountEquipmentPlan} from "./accountEquipmentPlan";
import {characterRosterRow} from "./characterUpgradeSummary";
import {abilityGuideRows} from "../../src/domain/abilities";
import type {Report} from "./report";

export async function getAccountActions(report:Report) {
 const [shops,catalog,breakpoints]=await Promise.all([getShopCatalog(),getCharacterCatalog(),getAbilityBreakpoints()]);
 const equipment=await getAccountEquipmentPlan(report,catalog,shops);
 const guides=new Map(abilityGuideRows(catalog.characters,report.roster,breakpoints,{}).map(row=>[row.id,row]));
 const ids=new Set(catalog.characters.map(character=>character.id));
 const rows=report.roster.filter(unit=>ids.has(unit.id)).map(unit=>characterRosterRow(unit,guides.get(unit.id),equipment.rows.find(row=>row.characterId===unit.id)?.slots??[],report.abilityBadges,report.orbInventory));
 const teams=await getWarGearTeams(report,catalog);
 const members=equipment.raidNames.map(name=>{
  const target=breakpoints[name] as {active?:{practical?:string};passive?:{practical?:string}}|undefined;
  return {name,owned:true,activeTarget:target?.active?.practical??"",passiveTarget:target?.passive?.practical??""};
 });
 const checkpoint=nextRoadmapTargets(selectedRaidRoadmap(members,false),rows);
 const focused=rows.map(unit=>{
  const slots=equipment.rows.find(row=>row.characterId===unit.id)?.slots??[];
  const guide=guides.get(unit.id);
  const raidTarget=checkpoint?.targets.find(target=>target.name===unit.name);
  function actions(tier?:WarGearCap){
   if(!tier&&!equipment.raidNames.includes(unit.name))return [];
   const missing=tier?warGearStatus(unit.items,tier).missing:[];
   const gear=slots.filter(slot=>slot.state!=="UNKNOWN"&&(tier
    ?missing.some(item=>item.slotId===slot.slotId)&&(slot.state==="EQUIP NOW"||slot.itemRarity===(tier==="gold"?"Epic":"Rare"))
    :slot.state==="EQUIP NOW"||["Epic","Legendary"].includes(slot.itemRarity)));
   // An omitted checkpoint ability has no gap. Zero is an invalid target.
   const activeTargetLevel=tier?warTierAbilityCap(tier):raidTarget?.active??1;
   const passiveTargetLevel=tier?warTierAbilityCap(tier):raidTarget?.passive??1;
   const targets=guide?{...guide,activeTargetLevel,passiveTargetLevel,recommended:true}:undefined;
   const options=characterRosterRow(unit,targets,gear,report.abilityBadges,report.orbInventory).actions.filter(action=>
    action.kind==="ascension"?(tier?!warTierProgressionMet(unit.progressionIndex,tier):unit.progressionIndex<12):
    action.kind!=="ability"||!!targets&&(activeTargetLevel>1||passiveTargetLevel>1));
   const rank=tier?warTierMinimumRank(tier):raidTarget?.rank;
   return rank!==undefined&&unit.rank<rank?[...options,{kind:"rank",rank,ready:false,label:"Rank → "+RANK_NAMES[rank],detail:RANK_NAMES[unit.rank]??"",href:"/characters/"+encodeURIComponent(unit.id)}]:options;
  }
  return {id:unit.id,name:unit.name,icon:unit.icon,raid:actions(),silver:actions("silver"),gold:actions("gold"),checkpoint:!!raidTarget};
 });
 return {equipment,rows,focused,teams};
}
