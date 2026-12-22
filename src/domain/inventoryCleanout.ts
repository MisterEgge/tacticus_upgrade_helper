import {equipmentCompatibility,equipmentFamily,equipmentStatsAtLevel,type EquipmentCharacter,type EquipmentDefinition} from "./equipmentCompatibility";
import {progressionRarity,progressionStars,CHARACTER_RARITIES,type CharacterRarity} from "./characterProgression";
import {preferredEquipmentItemId} from "./equipmentOptions";

export type CleanoutInventoryItem={id:string;name?:string;level:number;amount:number};
export type CleanoutUnit={id:string;name:string;faction?:string;progressionIndex:number;items:Array<{slotId:string;id:string;rarity?:string;level:number}>};
export type CleanoutDemand={characterId?:string;slotId?:string;recommendedItemId?:string;allocatedItemId?:string;allocatedLevel?:number};
export type CleanoutRecipient={id:string;name:string;owned:boolean;need:boolean;reason:string};
export type CleanoutStack={level:number;amount:number;keep:number;scrap:number;allocated:number};
export type CleanoutStatus="SCRAP SAFE"|"EXCESS"|"KEEP / RESERVED"|"UNKNOWN — DO NOT SCRAP"|"SITUATIONAL — REVIEW";
export type CleanoutRow={belowMinimum?:CharacterRarity;id:string;name:string;rarity:string;type:string;amount:number;keep:number;scrap:number;status:CleanoutStatus;reason:string;ownedReserve:number;futureReserve:number;futureRecipients:number;planned:number;invested:number;recipients:CleanoutRecipient[];stacks:CleanoutStack[]};

const tier=(rarity:string)=>CHARACTER_RARITIES.indexOf(rarity as typeof CHARACTER_RARITIES[number]);

export function cleanoutStage(level:number|undefined,units:Pick<CleanoutUnit,"progressionIndex">[]):{label:string;minimum:CharacterRarity}{
 if(units.some(unit=>progressionRarity(unit.progressionIndex)==="Mythic"))return {label:"Late game",minimum:"Epic"};
 if(!level||!Number.isInteger(level)||level<1)return {label:"Level unknown",minimum:"Common"};
 if(level<20)return {label:"Early game",minimum:"Common"};
 if(units.some(unit=>progressionStars(unit.progressionIndex)?.color==="blue"))return {label:"Late mid game",minimum:"Epic"};
 return {label:"Mid game",minimum:"Rare"};
}

type Recipient=EquipmentCharacter & {initialRarity?:string};

/** Equipment data supplies the slot rules. Join unlock tiers by ID, including new releases in either catalog. */
export function cleanoutCatalog(pool:EquipmentCharacter[],characters:Recipient[]):Recipient[]{
 const byId=new Map(characters.map(c=>[c.id,c]));
 for(const character of pool)byId.set(character.id,{...byId.get(character.id),...character});
 return [...byId.values()];
}

/** Audit exact compatibility against a named snapshot; future reserves are optional and explicit.
 * Leveled surplus and lower-chance block alternatives require a manual decision, never automatic salvage.
 */
export function inventoryCleanout(items:CleanoutInventoryItem[],units:CleanoutUnit[],demands:CleanoutDemand[],catalog:Recipient[],equipment:Record<string,EquipmentDefinition>,options:{reserveLocked:boolean;minimum?:CharacterRarity}={reserveLocked:true}):CleanoutRow[] {
 const grouped=new Map<string,CleanoutStack[]>();
 for(const item of items){
  if(!Number.isInteger(item.amount)||item.amount<=0)continue;
  const stacks=grouped.get(item.id)??[];
  const stack=stacks.find(stack=>stack.level===item.level);
  if(stack)stack.amount+=item.amount;
  else stacks.push({level:item.level,amount:item.amount,keep:0,scrap:0,allocated:0});
  grouped.set(item.id,stacks);
 }
 const owned=new Map(units.map(unit=>[unit.id,unit]));
 const uniqueDemands=[...demands.reduce((map,demand,index)=>map.set(demand.characterId&&demand.slotId?`${demand.characterId}:${demand.slotId}`:`demand:${index}`,demand),new Map<string,CleanoutDemand>()).values()];
 const rows=[...grouped].map(([id,stacks]):CleanoutRow=>{
  stacks.sort((a,b)=>b.level-a.level);
  const planned=uniqueDemands.filter(demand=>(demand.allocatedItemId??demand.recommendedItemId)===id);
  const item=equipment[id],amount=stacks.reduce((sum,stack)=>sum+stack.amount,0);
  const row:CleanoutRow={id,name:item?.name??items.find(item=>item.id===id)?.name??id,rarity:item?.rarity??"Unknown",type:item?.type??"Unknown",amount,keep:amount,scrap:0,status:"UNKNOWN — DO NOT SCRAP",reason:"Item definition or exact compatibility is missing.",ownedReserve:0,futureReserve:0,futureRecipients:0,planned:0,invested:0,recipients:[],stacks};
  row.planned=planned.length;
  for(const demand of planned){const stack=stacks.find(stack=>stack.level===(demand.allocatedLevel??1));if(stack&&stack.allocated<stack.amount)stack.allocated++;}
  const unknown=(reason:string)=>{row.reason=reason;for(const stack of stacks)stack.keep=stack.amount;return row;};
  if(!item||tier(item.rarity)<0||!catalog.length||!equipmentFamily(id))return unknown(row.reason);
  if(stacks.some(stack=>!equipmentStatsAtLevel(item,stack.level)))return unknown("Item level stats are unavailable; do not infer a comparison from level 1.");
  const compatible=catalog.filter(character=>equipmentCompatibility(item,character)==="compatible");
  if(catalog.some(character=>equipmentCompatibility(item,character)==="unknown"))return unknown("At least one possible recipient has unresolved exact compatibility.");
  if(!compatible.length)return unknown("No compatible character is verified in the equipment source snapshot.");
  for(const character of compatible){
   const unit=owned.get(character.id);
   if(unit&&(!progressionRarity(unit.progressionIndex)||unit.items.some(held=>{
    const old=equipment[held.id];
    return !old||old.type===item.type&&(!equipmentStatsAtLevel(old,held.level)||tier(old.rarity)<0);
   })))return unknown("Check character progression and equipped item levels before salvaging.");
  }
  if(options.minimum&&tier(row.rarity)<tier(options.minimum))row.belowMinimum=options.minimum;
  row.status="KEEP / RESERVED";
  return row;
 });

 // A slot competes for one physical copy across all tiers and variants.
 // Start with planned copies, then fill the most constrained owned slots first.
 const available=rows.filter(row=>row.status==="KEEP / RESERVED");
 const plannedSlots=new Map(uniqueDemands.map(d=>[d.characterId+":"+d.slotId,d.allocatedItemId??d.recommendedItemId]));
 const requests=catalog.flatMap(character=>{
  const unit=owned.get(character.id);
  const unlockTier=unit?-1:tier(character.initialRarity??"");
  // Unlock rarity sets the target. The account floor determines usable substitutes.
  const choices=available.filter(row=>!row.belowMinimum&&equipmentCompatibility(equipment[row.id]!,character)==="compatible");
  return character.equipment.flatMap((type,index)=>{
   const ordinal=character.equipment.slice(0,index).filter(t=>t===type).length;
   const equipped=unit?.items.filter(item=>equipment[item.id]?.type===type)??[];
   const held=equipped[ordinal];
   const slotId=held?.slotId??"Slot"+(index+1);
   const planned=(!held&&equipped.some(item=>item.slotId===slotId))?undefined:plannedSlots.get(character.id+":"+slotId);
   if(planned){
    rows.find(row=>row.id===planned)?.recipients.push({id:character.id,name:character.name,owned:true,need:true,reason:"Planned replacement"});
    return [];
   }
   const options=choices.flatMap(row=>{
    if(row.type!==type)return [];
    const old=held&&equipment[held.id];
    const preferred=preferredEquipmentItemId(character,character.traits??[],character.equipment,row.rarity,held?.id??row.id,equipment);
    const alternate=!!preferred&&preferred!==row.id;
    if(unit&&alternate)return [];
    if(held&&old&&!preferred){
     if(equipmentFamily(row.id)!==equipmentFamily(held.id))return [];
     if(tier(row.rarity)<tier(old.rarity))return [];
    }
    const future=unit&&tier(row.rarity)>tier(progressionRarity(unit.progressionIndex)!);
    const unlockReason=tier(row.rarity)<unlockTier?`Temporary gear · ${character.initialRarity} target`:
     alternate?"Temporary gear · preferred variant unavailable":unlockTier<0?"Future unlock":`${character.initialRarity} unlock`;
    const reason=!unit?unlockReason:future?"Future ascension":!held?"Empty slot":
     preferred?type==="I_Block"?"Preferred block chance":type==="I_Crit"?"Act of Faith crit damage":"Health + armor":
     old?.rarity===row.rarity?"Higher level":"Higher rarity";
    const stats=equipment[row.id]!.baseStats;
    // Without a current family, break ties by reliability after trait preferences.
    const chance=stats?.critChance??stats?.blockChance??stats?.critChanceBonus??stats?.blockChanceBonus??0;
    const minLevel=held&&old?.rarity===row.rarity&&!preferred?held.level+1:1;
    if(row.stacks[0]!.level<minLevel)return [];
    return [{row,reason,minLevel,chance,alternate}];
   }).sort((a,b)=>tier(b.row.rarity)-tier(a.row.rarity)||Number(a.alternate)-Number(b.alternate)||
    b.chance-a.chance||b.row.stacks[0]!.level-a.row.stacks[0]!.level||a.row.id.localeCompare(b.row.id));
   return options.length?[{character,owned:!!unit,unlockTier,options}]:[];
  });
 }).sort((a,b)=>Number(b.owned)-Number(a.owned)||a.options.length-b.options.length||b.unlockTier-a.unlockTier||a.character.id.localeCompare(b.character.id));

 for(const {character,owned:isOwned,options:choices} of requests){
  for(const {row,reason,minLevel} of choices){
   const stack=row.stacks.find(s=>s.level>=minLevel&&s.amount>s.allocated+s.keep);
   if(!stack)continue;
   stack.keep++;
   if(isOwned)row.ownedReserve++;
   else row.futureRecipients++;
   row.recipients.push({id:character.id,name:character.name,owned:isOwned,need:true,reason});
   break;
  }
 }
 for(const row of available){
  const {stacks,amount}=row,item=equipment[row.id]!;
  row.futureReserve=options.reserveLocked?row.futureRecipients:0;
  const reserve=Math.min(amount,row.ownedReserve+row.planned+row.futureReserve);
  // Exact planned copy levels are protected before filling the rest with the best copies.
  for(const stack of stacks)stack.keep=stack.allocated;
  let left=Math.max(0,reserve-stacks.reduce((sum,stack)=>sum+stack.keep,0));
  for(const stack of stacks){const keep=Math.min(left,stack.amount-stack.keep);stack.keep+=keep;left-=keep;}
  for(const stack of stacks){
   if(stack.level>1){row.invested+=stack.amount-stack.keep;stack.keep=stack.amount;}
   stack.scrap=stack.amount-stack.keep;
  }
  row.keep=stacks.reduce((sum,stack)=>sum+stack.keep,0);row.scrap=amount-row.keep;
  const lowBlock=item.type==="I_Block"&&(item.baseStats?.blockChance??100)<30;
  if(lowBlock){for(const stack of stacks){stack.keep=stack.amount;stack.scrap=0;}row.keep=amount;row.scrap=0;row.status="SITUATIONAL — REVIEW";row.reason="Lower block chance is not the default upgrade target, but its larger block can save a fragile character. Review manually; no automatic salvage.";continue;}
  row.status=row.scrap?(row.keep?"EXCESS":"SCRAP SAFE"):"KEEP / RESERVED";
  row.reason=[row.ownedReserve?`${row.ownedReserve} owned slot(s) reserved`:"No baseline reserve",row.futureReserve?`${row.futureReserve} locked-character reserve(s)`:row.futureRecipients?`${row.futureRecipients} locked slot(s) excluded by your scope`:"No locked recipients",row.planned?`${row.planned} planned allocation(s) protected`:null,row.invested?`${row.invested} leveled surplus copies protected for manual review`:null,row.scrap?`${row.scrap} level-1 copies above these reserves`:null].filter(Boolean).join(" · ");
  }
 return rows.sort((a,b)=>b.scrap-a.scrap||a.status.localeCompare(b.status)||a.name.localeCompare(b.name));
}
