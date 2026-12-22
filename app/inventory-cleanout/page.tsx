import "./cleanout.css";
import ReferenceDetails from "../components/ReferenceDetails";
import ResourceName from "../components/ResourceName";
import GearRarity from "../components/GearRarity";
import CollapsibleSection from "../components/CollapsibleSection";
import CharacterName from "../components/CharacterName";
import Nav from "../components/Nav";
import {getReport} from "../lib/report";
import {getCharacterCatalog} from "../lib/catalog";
import {getShopCatalog,getEquipmentCharacters} from "../lib/shops";
import {getAccountEquipmentPlan} from "../lib/accountEquipmentPlan";
import {cleanoutCatalog,cleanoutStage,inventoryCleanout} from "../../src/domain/inventoryCleanout";
import CleanoutTable from "./CleanoutTable";

export default async function InventoryCleanout({searchParams}:{searchParams:Promise<{scope?:string}>}) {
 const [report,catalog,shops,pool,params]=await Promise.all([getReport(),getCharacterCatalog(),getShopCatalog(),getEquipmentCharacters(),searchParams]);
 if(!report)return <main><Nav/><div className="empty">Run <code>npm run refresh</code>.</div></main>;
 const reserveLocked=params.scope!=="owned";
 const stage=cleanoutStage(report.source.powerLevel,report.roster);
 const planned=(await getAccountEquipmentPlan(report,catalog,shops)).tieredSlots.filter(slot=>slot.state==="EQUIP NOW"||slot.state==="LEVEL INVENTORY");
 const ready=planned.filter(slot=>slot.state==="EQUIP NOW");
 const sourceMatches=pool&&shops&&pool.sourceCommit===shops.sourceCommit;
 const recipients=sourceMatches?cleanoutCatalog(pool.characters,catalog.characters):[];
 // The live equipped slots prove equipment types for newly released owned characters.
 for(const unit of report.roster)if(!recipients.some(character=>character.id===unit.id)&&unit.items.length){
  const types=unit.items.map(item=>shops?.equipment[item.id]?.type).filter((type):type is string=>Boolean(type));
  if(types.length===unit.items.length)recipients.push({id:unit.id,name:unit.name,faction:unit.faction,equipment:types,traits:[]});
 }
 const rows=inventoryCleanout(report.unequippedInventory,report.roster,planned,recipients,sourceMatches?shops.equipment:{},{reserveLocked,minimum:stage.minimum});
 const future=rows.reduce((count,row)=>count+row.futureReserve,0);
 return <main><Nav/><header><div><h1>Inventory Cleanout</h1></div></header>
  <div className="cleanoutScope">
   <span>Reserve for</span>
   <a aria-current={!reserveLocked?"page":undefined} href="/inventory-cleanout?scope=owned">Owned roster</a>
   <a aria-current={reserveLocked?"page":undefined} href="/inventory-cleanout?scope=all">Owned + locked</a>
  </div>
  {sourceMatches&&<p className="cleanoutScope">
   <strong>{stage.label}</strong>
   <span>Spare gear · <GearRarity rarity={stage.minimum}/> and above</span>
   {reserveLocked&&<span>{future} {future===1?"copy":"copies"} for future unlocks</span>}
  </p>}
  {!sourceMatches&&<p role="alert">Salvage paused. Equipment and character data are missing or out of sync.</p>}
  <CleanoutTable rows={rows} reserveLocked={reserveLocked}/>
  {ready.length>0&&<CollapsibleSection title="Equip before cleaning out" summary={`${ready.length} reserved replacements`} defaultOpen={false}>
   <div className="tableWrap"><table><thead><tr><th>Character</th><th>Equip from inventory</th><th>Copy level</th></tr></thead><tbody>{ready.map(slot=><tr key={`${slot.character}:${slot.slotId}`}><td><CharacterName name={slot.character} id={slot.characterId}/></td><td><ResourceName id={slot.allocatedItemId??""} name={slot.target}/></td><td>{slot.allocatedLevel??1}</td></tr>)}</tbody></table></div>
  </CollapsibleSection>}
  <ReferenceDetails label="How gear is reserved">
   <p>Each slot gets one pick. Planned gear comes first, including copies that need refinement. Other slots follow Equipment preferences for block chance, health and armor, or Act of Faith crit damage. Otherwise, upgrades stay in the equipped family.</p>
   <p>Owned characters get first pick. If gear at a locked character’s unlock rarity is unavailable, keep the best compatible substitute down to your spare gear minimum. A better copy frees up the substitute for another slot or salvage.</p>
   <p>Spare gear starts at Common before level 20, Rare from level 20, and Epic with a blue star at level 20 or higher or with a Mythic character. Leveled gear and assigned replacements stay protected at any rarity.</p>
  </ReferenceDetails>
 </main>;
}
