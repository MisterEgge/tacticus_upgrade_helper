"use client";
import EquipmentItemTable from "./EquipmentItemTable";
import {groupEquipmentShopping} from "../../src/domain/equipmentShopping";

type Slot={itemRarity?:string;character:string;characterId?:string;slotId:string;minimumLevel?:number;currentItem:string;currentLevel:number;allocatedItemId?:string;acquisition:Array<{id:string;name:string}>};
export default function InventoryRefinements({slots,inventory}:{slots:Slot[];inventory:ReadonlyArray<{id:string;amount:number;level:number}>}){
 const choices=slots.flatMap(slot=>{
  const source=slot.acquisition.find(source=>source.id===slot.allocatedItemId)??slot.acquisition.find(source=>inventory.some(copy=>copy.id===source.id&&copy.amount>0&&copy.level<(slot.minimumLevel??1)));
  return source?[{slot,source:{...source,offers:[]}}]:[];
 });
 const groups=groupEquipmentShopping(choices);
 if(!groups.length)return null;
 const opportunities=groups.map(item=>{
  const copies=inventory.filter(copy=>copy.id===item.id),owned=copies.reduce((sum,copy)=>sum+copy.amount,0);
  return {
   ...item,
   cells:<><td>{owned}</td><td>{item.members.length}</td></>,
   details:<span>{copies.map(copy=>`${copy.amount} at level ${copy.level}`).join(" · ")} owned</span>
  };
 });
 return <section className="equipmentShopSummary" aria-label="Refine inventory"><h2>Refine inventory</h2>
  <EquipmentItemTable label="Refine inventory" headers={["Owned","Refine"]} items={opportunities}/>
 </section>;
}
