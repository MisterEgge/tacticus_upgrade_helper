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

function shoppingRow(item:ShoppingItem){
 const [first,...others]=[...item.offers]
  .sort((a,b)=>Number(b.access==="eligible")-Number(a.access==="eligible")||Number(b.match==="exact")-Number(a.match==="exact"))
  .filter((offer,index,all)=>all.findIndex(candidate=>candidate.shop===offer.shop)===index);
 const pool=first?.match==="pool";
 return {
  ...item,
  cells:<>
   <td>{item.members.length}</td>
   <td className="gearShop">{first?.shop??"—"}{others.length>0&&<span className="shopExtra"> +{others.length}</span>}</td>
   <td>{first?<>{pool&&<span className="poolNotice">Random pool</span>}<UnitPrice price={first.price}/></>:"No offer"}</td>
  </>,
  details:<>
   {first&&<div className="gearRoute"><span className="gearCompact">{first.shop} · {first.price}</span>{first.rotation}</div>}
   {others.map(offer=><div className="gearRoute" key={offer.shop}>
    <strong>{offer.shop}</strong><ResourceText text={offer.price}/>
    {offer.match==="pool"&&<span className="poolNotice">Random pool</span>}
    <span>{offer.rotation}</span>
   </div>)}
  </>
 };
}

export default function ShopShoppingList({items}:{items:ShoppingItem[]}){
 if(!items.length)return <p className="empty">No matching shop upgrades. Try another focus or search.</p>;
 return <>
  <p className="sub equipmentShopNote">Choose one item per slot. Open a row for recipients and shop times.</p>
  <EquipmentItemTable label="Shop upgrades" headers={["Qty","Shop","Unit price"]} items={items.map(shoppingRow)}/>
 </>;
}
