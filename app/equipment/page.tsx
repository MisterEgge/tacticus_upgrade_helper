import {getGearTransferContext} from "../lib/gearTransferContext";
import {getAccountEquipmentPlan} from "../lib/accountEquipmentPlan";
import Link from "next/link";
import {getEquipmentCharacters,getShopCatalog}from "../lib/shops";
import {getCharacterCatalog}from "../lib/catalog";
import Nav from "../components/Nav";
import {getReport}from "../lib/report";
import EquipmentTable from "./EquipmentTable";

export default async function Equipment({searchParams}:{searchParams:Promise<{tab?:string}>})
{
 const selected=await searchParams;
 const[report,shops,catalog]=await Promise.all([getReport(),getShopCatalog(),getCharacterCatalog()]);
 if(!report)return <main><Nav/><div className="empty">Run <code>npm run refresh</code>.</div></main>;
 const equipmentPlan=await getAccountEquipmentPlan(report,catalog,shops);
 const {rows,catalogEquipment,unitByName,catalogByName}=equipmentPlan;
 const defensiveAudit=report.roster.flatMap(unit=>
 {
   const character=catalogByName.get(unit.name);
   if(!character?.equipment.includes("I_Defensive")||character.traits.includes("MkXGravis"))return [];
   const item=unit.items.find(item=>item.slotId==="Slot2");
   const stats=item?catalogEquipment[item.id]?.baseStats:undefined;
   return [{name:unit.name,status:!item?"MISSING":!stats?"UNKNOWN":stats.hp&&stats.armor?"CORRECT":"MISMATCH",itemId:item?.id}];
 });
 const defensiveIssues=defensiveAudit.filter(row=>row.status!=="CORRECT");
 const defensiveCorrect=defensiveAudit.length-defensiveIssues.length;
 const [transferContext,equipmentCharacters]=await Promise.all([
  getGearTransferContext({report,catalog,shops,plan:equipmentPlan}),
  getEquipmentCharacters(),
 ]);
 if(transferContext){
  const characters=new Map(transferContext.characters.map(character=>[character.id,character]));
  for(const {id,name,faction,equipment} of equipmentCharacters?.characters??[]){
   characters.set(id,{id,name,faction,equipment});
  }
  transferContext.characters=[...characters.values()];
  const equippedIds=new Set(report.roster.flatMap(unit=>unit.items.map(item=>item.id)));
  for(const id of equippedIds){
   const definition=catalogEquipment[id];
   if(definition)transferContext.equipment[id]=definition;
  }
 }
 const goalRows=rows.map(row=>({...row,rarity:unitByName.get(row.character)?.rarity??"Unknown"}));
 return <main><Nav/><header><div><p className="eyebrow">EQUIPMENT</p><h1>Equipment upgrades</h1><p className="sub">Equip from inventory, move unused gear, or find shop upgrades.</p></div></header><section className="panel detailPanel equipmentPanel"><EquipmentTable key={selected.tab??"equip"} initialTab={selected.tab} transferContext={transferContext!} rows={goalRows} inventory={report.unequippedInventory}/></section><details className="equipmentAudit"><summary>Equipment checks · {defensiveIssues.length} health + armor checks needed · {report.equipmentAllocation.compatibilityUnknown.length} compatibility reviews</summary><p>{defensiveCorrect}/{defensiveAudit.length} eligible characters have health + armor equipment.</p>{defensiveIssues.length?<p>{defensiveIssues.map(row=>row.name).join(" · ")}</p>:null}{report.equipmentAllocation.compatibilityUnknown.length?<p>Compatibility needs review: {[...new Set(report.equipmentAllocation.compatibilityUnknown.map(row=>row.character))].join(" · ")}</p>:null}<Link className="sourceLink" href="/sources">Shop catalogs and stock tracking</Link></details></main>;
}
