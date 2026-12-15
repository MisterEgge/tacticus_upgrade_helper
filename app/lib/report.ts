import {cookies} from "next/headers";
import {createHash} from "node:crypto";
import {campaignKey,finalCampaignBattle,regularCampaignRequirements,type CampaignBattleDefinition} from "../../src/domain/campaigns";
import {progressionRarity} from "../../src/domain/characterProgression";
import type {OrbInventory} from "../../src/domain/orbPlanner";
import fs from "node:fs/promises";
import path from "node:path";
import {getCharacterCatalog} from "./catalog";
import type {AbilityBadgeInventory} from "../../src/domain/badgeInventory";
import type {RaidBossActivity} from "../../src/domain/raidBossActivity";
import { getSupabasePublicConfig } from "../../src/server/supabaseConfig";
import { createSupabaseServerClient } from "./supabase/server";

export type EquipmentRow = {
  character: string; characterId?: string; slotId: string; currentItem: string; currentRarity: string;
  currentLevel: number; accountPriority: number; recommendedItemId?: string; recommendedItem?: string; compatibleLegendaryItemIds?: string[];
  preferredLegendaryItemIds?: string[]; preferredLegendaryItems?: string[];
};
export type AbilityRow = {
  character:string; faction:string; activeId:string; activeLevel:number; passiveId:string; passiveLevel:number;
  activeTo17:boolean; passiveTo17:boolean; accountPriority:number; focus:string; basis:string; communityActiveTarget:string; communityPassiveTarget:string; targetConfidence:string;
};
export type RosterUnit = {
  id:string; icon?:string; name:string; faction:string; grandAlliance:string; rarity:string; rank:number; xpLevel:number;
  upgrades?:number[]; progressionIndex:number; shards:number; mythicShards:number; power?:number; abilities:Array<{id:string;level:number}>;
  items:Array<{slotId:string;level:number;id:string;name?:string;rarity?:string}>;
};
export type InventoryItem = { id:string; name?:string; level:number; amount:number };
export type Report = {
  generatedAt:string; source:{player:string;powerLevel:number};
  summary:{units:number;charactersWithAbilitiesBelow17:number;individualAbilityUpgradesTo17:number;legendaryUnderTierSlots:number};
  abilityQueue:AbilityRow[]; roster:RosterUnit[]; unequippedInventory:InventoryItem[];
  equipmentAllocation:{equipNow:EquipmentRow[];buyWatch:EquipmentRow[];compatibilityUnknown:EquipmentRow[]};
  clearCookie?:string;
  manualClears?:string[];
  campaignProgress?:Array<{id:string;name:string;type:"Standard"|"Mirror"|"Elite"|"EliteMirror";highestUnlockedBattle:number|null;highestCompletedBattle?:number|null;highestConfirmedThreeStarBattle?:number|null;battles:Array<{battleIndex:number;attemptsLeft:number;attemptsUsed:number}>}>;
  upgradeInventory?:Array<{id:string;name?:string;amount:number}>;
  orbInventory?:OrbInventory|null;
  abilityBadges?:AbilityBadgeInventory|null;
  raidBossActivity?:RaidBossActivity|null;
};
export async function getReport():Promise<Report|null>{
  if(getSupabasePublicConfig()){
    const supabase=await createSupabaseServerClient();
    const {data:{user},error:userError}=await supabase.auth.getUser();
    if(userError)throw new Error(`Could not verify report owner: ${userError.message}`);
    if(!user)return null;
    const {data,error}=await supabase.from("user_game_credentials").select("report_data").eq("user_id",user.id).maybeSingle();
    if(error){
      if(error.code==="42P01"||error.code==="PGRST205")return null;
      throw new Error(`Could not load this account's report: ${error.message}`);
    }
    if(!data?.report_data)return null;
    return addCharacterIcons(data.report_data as Report,user.id);
  }
  try{
    const report=JSON.parse(await fs.readFile(path.join(process.cwd(),"output","upgrade-report.json"),"utf8")) as Report;
    return addCharacterIcons(report);
  }catch{return null;}
}
// Manual clears affect recommendations only. Preserve the original report for sync and undo.
export function planningProgress(report:Report,battles:CampaignBattleDefinition[]) {
  const progress = (report.campaignProgress ?? []).map(({name,type,highestCompletedBattle,highestConfirmedThreeStarBattle}) =>
    ({name,type,highestCompletedBattle:highestCompletedBattle ?? null,highestConfirmedThreeStarBattle:highestConfirmedThreeStarBattle ?? null}));
  const cleared = new Set(report.manualClears);
  const campaigns = regularCampaignRequirements([...cleared]);
  for (const key of campaigns.flatMap(name=>[name,name+" Elite"])) {
    if (!cleared.has(key)) continue;
    const type = key.endsWith(" Elite") ? (key.includes(" Mirror") ? "EliteMirror" : "Elite") :
      (key.endsWith(" Mirror") ? "Mirror" : "Standard");
    const final = finalCampaignBattle(key,type,battles);
    if (!final) continue;
    const index = progress.findIndex(row=>campaignKey(row.name,row.type)===key);
    progress[index < 0 ? progress.length : index] = {name:key,type,highestCompletedBattle:final,highestConfirmedThreeStarBattle:final};
  }
  return progress;
}
async function addCharacterIcons(report:Report,owner="local"):Promise<Report>{
  report.clearCookie = "campaign-clears-" + createHash("sha256").update(owner).digest("hex").slice(0,16);
  report.manualClears = ((await cookies()).get(report.clearCookie)?.value ?? "").split("|").filter(Boolean);
  const catalog=await getCharacterCatalog();
  const byKey=new Map(catalog.characters.flatMap(c=>[[c.id.toLowerCase(),c],[c.name.toLowerCase(),c],[c.fullName.toLowerCase(),c],[c.shortName.toLowerCase(),c]] as const));
  report.roster=report.roster.map(u=>{const c=byKey.get(u.id.toLowerCase())??byKey.get(u.name.toLowerCase());return {...u,rarity:progressionRarity(u.progressionIndex)??"Unknown",icon:c?.icon??""};});
  return report;
}
export function targetName(row:EquipmentRow){return row.recommendedItem??row.preferredLegendaryItems?.join(", ")??row.preferredLegendaryItemIds?.join(", ")??"Review";}
export function unitFor(report:Report,name:string){return report.roster.find(unit=>unit.name===name);}
