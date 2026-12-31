"use client";
import EquipmentItemTable from "./EquipmentItemTable";
import {ResourceIcon,ResourceText} from "../components/ResourceName";
import {resourceTextId} from "../../src/domain/resourceIcons";
import type {EquipmentShopOffer} from "../../src/domain/shops";

type Recipient={itemRarity?:string;character:string;characterId?:string;slotId:string;currentItem:string;currentItemId?:string|undefined;currentLevel:number;minimumLevel?:number};
export type ShoppingItem={id:string;name:string;members:Array<{slot:Recipient}>;offers:EquipmentShopOffer[]};
function UnitPrice({price}:{price:string}){
 const currency=resourceTextId(price);
 const split=price.indexOf(" ");
 if(!currency||split<1)return <ResourceText text={price}/>;
 return <span className="resourceName" aria-label={price} title={price}>
  <ResourceIcon id={currency}/><span>{price.slice(0,split)}<span className="priceCurrency">{price.slice(split)}</span></span>
 </span>;
}

function shopLabel(offer:EquipmentShopOffer){
 return <>{offer.shop}{offer.match==="pool"&&<span className="shopStar" title="Random item">*</span>}</>;
}

function shoppingRow(item:ShoppingItem,shared:ReadonlySet<string>){
 const offers=[...item.offers]
  .sort((a,b)=>Number(b.access==="eligible")-Number(a.access==="eligible")||Number(b.match==="exact")-Number(a.match==="exact"))
  .filter((offer,index,all)=>all.findIndex(candidate=>candidate.shop===offer.shop)===index);
 return {
  ...item,
  cells:<>
   <td className="gearShop">{offers.map(offer=><div key={offer.shop}>{shopLabel(offer)}{!shared.has(offer.shop)&&<small>{offer.rotation}</small>}</div>)}</td>
   <td className="gearPrice">{offers.length?offers.map(offer=><div key={offer.shop}>
    <UnitPrice price={offer.price}/>
   </div>):"No offer"}</td>
  </>
 };
}

export default function ShopShoppingList({items}:{items:ShoppingItem[]}){
 if(!items.length)return <p className="empty">No matching shop upgrades. Try another focus or search.</p>;
 const offers=items.flatMap(item=>item.offers);
 const shared=new Set<string>();
 const schedules=new Map<string,string[]>();
 for(const [shop,routes] of Object.entries(Object.groupBy(offers,offer=>offer.shop))){
  const rotation=routes?.[0]?.rotation;
  if(!rotation||!routes?.every(route=>route.rotation===rotation))continue;
  shared.add(shop);
  schedules.set(rotation,[...(schedules.get(rotation)??[]),shop]);
 }
 const pools=[...new Set(offers.filter(offer=>offer.match==="pool").map(offer=>offer.shop))];
 return <>
  <div className="equipmentShopNote">
   {pools.length>0&&<span><span className="shopStar">*</span> {pools.join(", ")} · Item selected at random</span>}
   {[...schedules].map(([rotation,shops])=><span key={rotation}>{schedules.size===1&&shared.size===new Set(offers.map(offer=>offer.shop)).size?"Refresh":shops.join(", ")} · {rotation}</span>)}
  </div>
  <EquipmentItemTable label="Shop upgrades" headers={["Qty","Shop","Unit price"]} items={items.map(item=>shoppingRow(item,shared))}/>
 </>;
}
