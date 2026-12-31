"use client";
import {useGearTransfers,GearTransferTable,type ReallocationProps} from "../reallocation/ReallocationPlanner";
import EquipmentSlot,{equipmentSlotLabel} from "../components/EquipmentSlot";
import ShopShoppingList from "./ShopShoppingList";
import {groupEquipmentShopping} from "../../src/domain/equipmentShopping";
import GearRarity,{GearLevel} from "../components/GearRarity";

import InventoryRefinements from "./InventoryRefinements";
import ResourceName from "../components/ResourceName";
import {useState} from "react";
import Link from "next/link";
import ReferenceDetails from "../components/ReferenceDetails";
import CollapsibleSection from "../components/CollapsibleSection";
import CharacterName from "../components/CharacterName";
import type {EquipmentRow} from "../lib/report";
import {equipmentTargetRarities,type EquipmentTargetRarity} from "../../src/domain/equipmentTier";
import type {EquipmentShopOffer} from "../../src/domain/shops";
import {equipmentTeamGoal,equipmentOptionFitsGoal,type EquipmentScope} from "../../src/domain/equipmentGoals";
import {allocateEquipmentActions} from "../../src/domain/equipmentActions";
import ViewTabs from "../components/ViewTabs";
import SpecificCharacterEquipment from "./SpecificCharacterEquipment";

type Source={id:string;name:string;shops:string[];offers:EquipmentShopOffer[]};
type Holder={character:string;characterId:string;slotId:string;level:number};
type Slot=EquipmentRow&{currentItemId?:string|undefined;state:string;target:string;itemRarity:EquipmentTargetRarity;acquisition:Source[];available:number;freeCopies:number;allocatedItemId?:string;holders:Holder[];goalLabel?:string;reason?:string;minimumLevel?:number;allocatedLevel?:number;copiesToLevel?:number};
type Row={character:string;characterId?:string;rarity:string;slots:Slot[]};
function UpgradeItem({slot}:{slot:Slot}){
 const source=slot.acquisition.find(source=>source.id===slot.allocatedItemId)??slot.acquisition[0];
 return <ResourceName id={source?.id??""} name={source?.name??slot.target}/>;
}
function UpgradeTable({slots,kind}:{slots:Slot[];kind:"ready"|"level"}){
 return <div className="tableWrap"><table><thead><tr><th>Character</th><th>{kind==="ready"?"Equip this":"Item to level"}</th><th>{kind==="ready"?"Replace":"Next goal"}</th></tr></thead><tbody>{slots.map(slot=><tr key={`${slot.character}:${slot.slotId}:${slot.itemRarity}`}><td><CharacterName name={slot.character} id={slot.characterId}/><EquipmentSlot slotId={slot.slotId}/><small>{slot.goalLabel}</small></td><td>{kind==="ready"?<><UpgradeItem slot={slot}/><GearLevel rarity={slot.itemRarity} level={slot.allocatedLevel??1}/></>:<><ResourceName id={slot.currentItemId??""} name={slot.currentItem}/><GearLevel rarity={slot.currentRarity} level={slot.currentLevel}/></>}</td><td>{kind==="ready"?<><ResourceName id={slot.currentItemId??""} name={slot.currentItem}/><GearLevel rarity={slot.currentRarity} level={slot.currentLevel}/></>:slot.target}</td></tr>)}</tbody></table></div>;
}

function RarityFilter<T>({items,rarity,children,byTier=false}:{byTier?:boolean;items:T[];rarity:(item:T)=>string|undefined;children:(items:T[])=>React.ReactNode}){
 const [selected,setSelected]=useState("");
 const tierOf=(item:T)=>rarity(item)??"Unknown";
 const order:string[]=["Common",...equipmentTargetRarities,"Mythic"];
 const tiers=[...new Set(items.map(tierOf))].sort((a,b)=>order.indexOf(a)-order.indexOf(b));
 if(byTier){
  const options=[...new Set([...equipmentTargetRarities,...tiers])];
  const matches=selected?items.filter(item=>tierOf(item)===selected):items;
  return <>
   <div className="gearTierChoice"><label>Item rarity
    <select value={selected} onChange={event=>setSelected(event.target.value)}>
     <option value="">All rarities ({items.length})</option>
     {options.map(tier=><option key={tier} value={tier}>{tier} ({items.filter(item=>tierOf(item)===tier).length})</option>)}
    </select></label>
    {!selected&&tiers.length===1&&<span>Only {tiers[0]} matches</span>}
   </div>
   {selected&&!matches.length?<p className="empty" role="status">No {selected} upgrades match your focus and search. <button type="button" onClick={()=>setSelected("")}>Show all rarities</button></p>:children(matches)}
  </>;
 }
 const active=tiers.includes(selected)?selected:"";
 return <>
  {tiers.length>1&&<div role="group" aria-label="Gear rarity" className="equipmentRarityFilter">
   {["",...tiers].map(tier=><button type="button" key={tier} aria-pressed={active===tier} onClick={()=>setSelected(tier)}>
    {tier?<GearRarity rarity={tier}/>:"All"} ({tier?items.filter(item=>tierOf(item)===tier).length:items.length})
   </button>)}
  </div>}
  {children(active?items.filter(item=>tierOf(item)===active):items)}
 </>;
}

export default function EquipmentTable({rows:initialRows,inventory,transferContext,initialTab}:{initialTab?:string|undefined;transferContext:ReallocationProps;rows:Row[];inventory:ReadonlyArray<{id:string;amount:number;level:number}>})
{
 const {transfers,planningRoles,planningScores,roles,warUnknown,war:warGoals,campaignHelpers}=useGearTransfers(transferContext);
 const transferredSlots=new Set(transfers.map(item=>`${item.recipient}:${item.recipientSlot}`));
 const [scope,setScope]=useState<EquipmentScope|"character">(planningScores?"priorities":"raid");
 const raid=new Set(transferContext.raidNames);
 const enabledModes=transferContext.planningPreferences?.modes;
 const reassigned=planningScores?allocateEquipmentActions(initialRows.flatMap(row=>row.slots.map(slot=>{const {allocatedItemId,allocatedLevel,...candidate}=slot;return {...candidate,planningPriority:planningScores[row.character]??0};})),[...inventory]):null;
 const rows=reassigned?initialRows.map(row=>({...row,slots:reassigned.filter(slot=>slot.character===row.character)})):initialRows;
 const goalScope=scope==="teams"||scope==="raid"||scope==="war";
 const scopedRows=rows.flatMap(row=>{
  if(scope==="priorities"&&(planningScores?.[row.character]??0)<=0)return [];
  const goal=equipmentTeamGoal(row.character,row.rarity,raid,warGoals,scope==="priorities"?(enabledModes?.includes("raid")&&raid.has(row.character)?"raid":enabledModes?.includes("war")&&warGoals.has(row.character)?"war":"all"):scope==="character"?"all":scope);
  if(goalScope&&!goal||scope==="campaign"&&!planningRoles[row.character]?.includes("campaign"))return [];
  const slots=row.slots.filter(slot=>slot.state==="EQUIP NOW"||(goal?equipmentOptionFitsGoal(slot.currentRarity,slot.itemRarity,row.rarity,goal):["Common",...equipmentTargetRarities,"Mythic"].indexOf(slot.itemRarity)>=["Common",...equipmentTargetRarities,"Mythic"].indexOf(slot.currentRarity))).map(slot=>goal?{...slot,goalLabel:goal.priority===100?goal.label:`${goal.label} · ${goal.rarity} ${goal.level}`}:slot);
  return [{...row,slots,goal}];
 }).sort((a,b)=>(scope==="priorities"?(planningScores?.[b.character]??0)-(planningScores?.[a.character]??0):Number(raid.has(b.character))-Number(raid.has(a.character)))||(b.goal?.priority??0)-(a.goal?.priority??0));
 const [query,setQuery]=useState("");
 const matches=(value:string)=>value.toLowerCase().includes(query.toLowerCase().trim());
 const matchesSlot=(slot:Slot)=>matches(`${slot.character} ${equipmentSlotLabel(slot.slotId)} ${slot.currentItem} ${slot.target} ${slot.acquisition.flatMap(source=>source.offers.map(offer=>offer.shop)).join(" ")}`);
 const readyInScope=scopedRows.flatMap(row=>row.slots.filter(slot=>slot.state==="EQUIP NOW"));
 const ready=readyInScope.filter(matchesSlot);
 const outsideReady=rows.flatMap(row=>row.slots.filter(slot=>slot.state==="EQUIP NOW")).length-readyInScope.length;
 const assignedSlots=new Set(rows.flatMap(row=>row.slots.filter(slot=>slot.state==="EQUIP NOW").map(slot=>`${slot.character}:${slot.slotId}`)));
 const levelActions=scopedRows.flatMap(row=>row.slots.filter(slot=>(slot.state==="LEVEL UP"||slot.state==="LEVEL INVENTORY")&&!assignedSlots.has(`${slot.character}:${slot.slotId}`)&&!transferredSlots.has(`${slot.character}:${slot.slotId}`)&&matchesSlot(slot)));

 const visibleTransfers=transfers.filter(item=>scopedRows.some(row=>row.character===item.recipient&&row.slots.some(slot=>slot.slotId===item.recipientSlot&&slot.acquisition.some(source=>source.id===item.itemId)))&&matches(`${item.character} ${item.recipient} ${item.itemName} ${item.replacesName} ${equipmentSlotLabel(item.slotId)} ${equipmentSlotLabel(item.recipientSlot)}`));
 const refinementSlots=new Set(scopedRows.flatMap(row=>row.slots.filter(slot=>slot.state==="LEVEL INVENTORY").map(slot=>`${slot.character}:${slot.slotId}`)));
 const shopUpgrades=[...scopedRows.flatMap(row=>row.slots.filter(slot=>slot.state!=="UNKNOWN"&&slot.state!=="LEVEL INVENTORY"&&!refinementSlots.has(`${slot.character}:${slot.slotId}`)&&slot.freeCopies<=0&&!transferredSlots.has(`${slot.character}:${slot.slotId}`)&&!assignedSlots.has(`${slot.character}:${slot.slotId}`)).flatMap(slot=>slot.acquisition.filter(source=>source.offers.length).map(source=>({slot,source})))).reduce((choices,choice)=>choices.set(`${choice.slot.character}:${choice.slot.slotId}:${choice.source.id}`,choice),new Map<string,{slot:Slot;source:Source}>()).values()];
 const shoppingItems=groupEquipmentShopping(shopUpgrades).filter(item=>matches(`${item.name} ${item.members.map(({slot})=>`${slot.character} ${slot.currentItem} ${equipmentSlotLabel(slot.slotId)}`).join(" ")} ${item.offers.map(offer=>`${offer.shop} ${offer.rotation}`).join(" ")}`));
 return <>
  <div className="abilityViews"><label>Upgrade focus<select aria-label="Equipment upgrade focus" value={scope} onChange={event=>setScope(event.target.value as EquipmentScope|"character")}><option value="priorities">Account priorities</option><option value="character">Specific Character</option><option value="raid">Main raid team</option><option value="teams">Raid first, then active War teams</option><option value="war">Active War teams</option><option value="campaign">Incomplete campaigns</option><option value="all">Full roster</option></select></label></div>
  {scope==="character"?<SpecificCharacterEquipment context={{...transferContext,campaignHelpers}} roles={planningRoles} protectedRoles={roles} warUnknown={warUnknown}/>:<>
  <input className="equipmentSearch" aria-label="Search equipment upgrades" placeholder="Search character, item, slot, or shop…" value={query} onChange={event=>setQuery(event.target.value)}/>
  {scope==="raid"&&!raid.size?<p className="sub">Choose your <Link className="sourceLink" href="/guild-raid">main Raid team</Link> to see its equipment upgrades.</p>:null}
  <ReferenceDetails label="Equipment goals and caps">
   {goalScope && <p>Raid targets Epic or Legendary. War minimums are Epic 9 for Gold and Rare 7 for Silver. Keep stronger gear. Defense reserves are excluded.</p>}
   <p>Account priorities determine who gets each copy. Block upgrades favor higher chances. Refinement estimates use three hits and the equipped booster.</p>
  </ReferenceDetails>
  <ViewTabs label="Equipment tasks" defaultTab={initialTab==="transfers"?"Transfers":initialTab==="refine"?"Refine":initialTab==="shop"?"Shop upgrades":"Equip now"} tabs={[
  {label:"Equip now",content:<RarityFilter items={ready} rarity={slot=>slot.itemRarity}>{ready=><CollapsibleSection title="Equip now" summary={`${ready.length} ready`} className="equipmentActions" showToggleLabel>
   {ready.length?<UpgradeTable slots={ready} kind="ready"/>:<p className="sub">{query.trim()?"No inventory upgrades match this search.":"No inventory upgrades for this focus."}</p>}
   {outsideReady>0?<button className="sourceLink" onClick={()=>setScope("all")}>{outsideReady} equip-now actions outside this focus · View full roster</button>:null}
  </CollapsibleSection>}</RarityFilter>},
  {label:"Transfers",content:<RarityFilter items={visibleTransfers} rarity={item=>item.rarity}>{items=><GearTransferTable transfers={items}/>}</RarityFilter>},
  {label:"Refine",content:<RarityFilter byTier items={levelActions} rarity={slot=>slot.itemRarity}>{levelActions=><>
  <InventoryRefinements slots={levelActions.filter(slot=>slot.state==="LEVEL INVENTORY")} inventory={inventory}/>
  {levelActions.some(slot=>slot.state==="LEVEL UP")?<CollapsibleSection title="Level equipped gear" defaultOpen={false} summary={`${levelActions.filter(slot=>slot.state==="LEVEL UP").length} equipped items`}><UpgradeTable slots={levelActions.filter(slot=>slot.state==="LEVEL UP")} kind="level"/></CollapsibleSection>:null}

  {!levelActions.length?<p className="sub">No refinement upgrades in this focus.</p>:null}
  </>}</RarityFilter>},
  {label:"Shop upgrades",content:<RarityFilter byTier items={shoppingItems} rarity={item=>item.members[0]?.slot.itemRarity}>{shoppingItems=><section className="equipmentShopSummary" aria-label="Shop upgrade opportunities"><ShopShoppingList items={shoppingItems}/></section>}</RarityFilter>}
  ]}/>
  </>}

 </>;
}
