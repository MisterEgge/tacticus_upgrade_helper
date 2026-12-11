import {campaignCompletionStatus,campaignKey,finalCampaignBattle,regularCampaignRequirements,requiredCampaignName,type CampaignBattleDefinition} from "./campaigns";
import rosters from "../../config/campaign_rosters.json";
type CampaignCharacter={name:string;campaignsRequiredIn:string[];faction?:string;alliance?:string};
const normalized=(value:string|undefined)=>(value??"").toLowerCase().replace(/[^a-z]/g,"").replace(/^imperium$/,"imperial");

/** Eligibility is not a requirement. Optional helpers need an explicit plan entry. */
export function campaignRosterMemberships(character:CampaignCharacter,selectedHelpers:ReadonlyMap<string,readonly string[]>=new Map()):string[]{
 const names=new Set(regularCampaignRequirements(character.campaignsRequiredIn));
 const planned=regularCampaignRequirements(selectedHelpers.get(character.name)??[]);
 for(const [name,rule]of Object.entries(rosters.campaigns)){
  if(planned.includes(name)&&(normalized(character.faction)===normalized(rule.faction)||"helperAlliance" in rule&&normalized(character.alliance)===normalized(rule.helperAlliance)))names.add(name);
 }
 return [...names];
}

/** Every known variant must be completed; an absent Elite export is not completion. */
function activeCampaignProtection(memberships:ReadonlyMap<string, readonly string[]>,progress:Array<{name:string;type:string;highestCompletedBattle?:number|null}>,battles:CampaignBattleDefinition[]){
 const campaignNames:string[]=[],campaignUnknown:string[]=[];
 const variants=new Map<string,Map<string,number|null>>();
 for(const battle of battles){
  const name=requiredCampaignName({name:battle.campaign,type:battle.campaignType});
  const finals=variants.get(name)??new Map<string,number|null>();
  const key=campaignKey(battle.campaign,battle.campaignType);
  if(!finals.has(key))finals.set(key,finalCampaignBattle(battle.campaign,battle.campaignType,battles));
  variants.set(name,finals);
 }
 const known=new Set<string>(),unfinished=new Set<string>();
 for(const campaign of progress){
  const name=requiredCampaignName(campaign);
  const key=campaignKey(campaign.name,campaign.type);
  const status=campaignCompletionStatus(campaign.highestCompletedBattle,variants.get(name)?.get(key)??null);
  if(status==="unknown")continue;
  known.add(key);
  if(status==="unfinished")unfinished.add(name);
 }
 const unknown=new Set([...variants].filter(([,finals])=>[...finals.keys()].some(key=>!known.has(key))).map(([name])=>name));
 for(const [character,names] of memberships)for(const name of names){
  if(!variants.has(name)||unknown.has(name))campaignUnknown.push(character);
  if(unfinished.has(name))campaignNames.push(character);
 }
 return {campaignNames:[...new Set(campaignNames)],campaignUnknown:[...new Set(campaignUnknown)]};
}

/** Required membership comes only from verified mandatory catalog entries. */
export function campaignGearProtection(characters:CampaignCharacter[],progress:Parameters<typeof activeCampaignProtection>[1],battles:CampaignBattleDefinition[]){
 return activeCampaignProtection(new Map(characters.map(character=>[character.name,campaignRosterMemberships(character)])),progress,battles);
}

export function campaignHelperAssignments(characters:CampaignCharacter[],focus:Record<string,{campaignHelpersFor?:string[];modes?:string[]}>){
 const selected=new Map(Object.entries(focus).filter(([,entry])=>entry.campaignHelpersFor?.length).map(([name,entry])=>[name,entry.campaignHelpersFor!]));
 return new Map(characters.filter(character=>selected.has(character.name)).flatMap(character=>{
  const names=campaignRosterMemberships({...character,campaignsRequiredIn:[]},selected);
  return names.length ? [[character.name,names] as const] : [];
 }));
}

/** An explicit campaign assignment selects a helper; generic Campaign focus does not. */
export function campaignHelperProtection(characters:CampaignCharacter[],progress:Parameters<typeof campaignGearProtection>[1],battles:CampaignBattleDefinition[],focus:Parameters<typeof campaignHelperAssignments>[1]){
 return activeCampaignProtection(campaignHelperAssignments(characters,focus),progress,battles);
}
