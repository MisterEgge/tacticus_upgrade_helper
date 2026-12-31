"use client";
import CharacterName from "../components/CharacterName";
import GearRarity from "../components/GearRarity";
import EquipmentSlot from "../components/EquipmentSlot";
import ResourceName,{ResourceText} from "../components/ResourceName";
import type {EquipmentShopOffer} from "../../src/domain/shops";

type Recipient={itemRarity?:string;character:string;characterId?:string;slotId:string;currentItem:string;currentItemId?:string|undefined;currentLevel:number;minimumLevel?:number};
export type ShoppingItem={id:string;name:string;members:Array<{slot:Recipient}>;offers:EquipmentShopOffer[]};
function ShopName({offer}:{offer:EquipmentShopOffer}){
 return <span className="shopSource"><strong>{offer.shop}</strong>{offer.match==="pool"&&<small>Random pool</small>}</span>;
}

function ShoppingRow({item}:{item:ShoppingItem}){
 const [first,...others]=[...item.offers]
  .sort((a,b)=>Number(b.access==="eligible")-Number(a.access==="eligible")||Number(b.match==="exact")-Number(a.match==="exact"))
  .filter((offer,index,all)=>all.findIndex(candidate=>candidate.shop===offer.shop)===index);
 const rarity=item.members[0]?.slot.itemRarity;
 const count=item.members.length;
 const recipients=Object.groupBy(item.members,({slot})=>slot.characterId??slot.character);
 return <article aria-label={`${item.name}: ${count} ${count===1?"copy":"copies"} needed`}>
  <details className="shopRow">
   <summary>
    <span className="shopItem"><ResourceName id={item.id} name={item.name}/>{rarity&&<GearRarity rarity={rarity}/>}</span>
    <strong className="shopCount">×{count}</strong>
    {first?<><ShopName offer={first}/><span className="shopPrice"><ResourceText text={first.price}/></span></>:<span>No offer listed</span>}
    <span className="shopExpand" aria-hidden="true">⌄</span>
   </summary>
   <div className="shopDetail">
    <div className="shopRoutes">
     {first&&<span>{first.rotation}</span>}
     {others.map(offer=><div key={offer.shop}>
      <ShopName offer={offer}/><ResourceText text={offer.price}/><span>{offer.rotation}</span>
     </div>)}
    </div>
    <ul aria-label="Recipients">
     {Object.entries(recipients).map(([id,members])=>{
      const recipient=members![0]!.slot;
      return <li key={id}>
       <CharacterName id={recipient.characterId} name={recipient.character}/>
       {members!.map(({slot})=><EquipmentSlot key={slot.slotId} slotId={slot.slotId}/>)}
      </li>;
     })}
    </ul>
   </div>
  </details>
 </article>;
}

export default function ShopShoppingList({items}:{items:ShoppingItem[]}){
 if(!items.length)return <p className="empty">No matching shop upgrades. Try another focus or search.</p>;
 return <>
  <p className="sub equipmentShopNote">Prices per copy. Choose one alternative per slot.</p>
  <div className="shopList">{items.map(item=><ShoppingRow key={item.id} item={item}/>)}</div>
 </>;
}
