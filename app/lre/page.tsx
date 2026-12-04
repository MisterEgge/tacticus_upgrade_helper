import Nav from "../components/Nav";
import {getReport} from "../lib/report";
import {getCharacterCatalog} from "../lib/catalog";
import {getGearTransferContext} from "../lib/gearTransferContext";
import {getAccountEquipmentPlan} from "../lib/accountEquipmentPlan";
import {getShopCatalog} from "../lib/shops";
import {planLegendaryEvents} from "../../src/domain/legendaryEvents";
import type {EquipmentFocus} from "../../src/domain/equipmentFocus";
import LrePlanner from "./LrePlanner";
import {readFile} from "node:fs/promises";

export default async function LegendaryReleaseEvents(){
 const [report,catalog]=await Promise.all([getReport(),getCharacterCatalog()]);
 if(!report)return <main><Nav/><div className="empty">Sync your account to prepare for Legendary Release Events.</div></main>;
 const priorities=await readFile("config/character_priorities.json","utf8").then(text=>JSON.parse(text) as Record<string,EquipmentFocus>);
 const events=planLegendaryEvents(report.legendaryEvents??[],catalog.characters,report.roster,priorities);
 if(!events.length)return <main><Nav/><header><div><p className="eyebrow">LEGENDARY RELEASE</p><h1>LRE planner</h1><p className="sub">Plan for active events using your synced event progress.</p></div></header>
  <section className="panel detailPanel"><div className="empty">No active LREs with unfinished battles were found in the synced account. Refresh during an event to load its tracks and progress.</div></section>
 </main>;
 const shops=await getShopCatalog();
 const plan=await getAccountEquipmentPlan(report,catalog,shops);
 const gearContext=await getGearTransferContext({report,catalog,shops,plan});
 if(!gearContext)throw new Error("Could not build the LRE equipment setup.");
 return <main><Nav/><header><div><p className="eyebrow">LEGENDARY RELEASE</p><h1>LRE planner</h1><p className="sub">Choose an active event, review the best track fits, then set up your owned characters.</p></div></header>
  <section className="panel detailPanel"><LrePlanner events={events} gearContext={gearContext}/></section>
 </main>;
}
