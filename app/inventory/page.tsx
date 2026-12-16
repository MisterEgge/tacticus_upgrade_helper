import Nav from "../components/Nav";import{getReport}from"../lib/report";import InventoryTable from "./InventoryTable";import {getAccountInventory} from "../lib/accountInventory";
export default async function Inventory(){const r=await getReport();if(!r)return <main><Nav/><div className="empty">Run <code>npm run refresh</code>.</div></main>;
const all=await getAccountInventory(r);
return <main><Nav/><header><div><h1>Inventory Demand</h1><p className="sub">Check refinement levels before equipping a copy.</p></div></header><section className="panel tablePanel"><InventoryTable rows={all}/></section></main>}
