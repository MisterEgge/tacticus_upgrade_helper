import ResourceName,{ResourceText} from "./ResourceName";
import {equipmentOffersForItem,type ShopCatalog} from "../../src/domain/shops";

type Target={recommendedItemId?:string;preferredLegendaryItemIds?:string[]};
export default function EquipmentSources({target,catalog,powerLevel}:{target:Target;catalog:ShopCatalog|null;powerLevel:number|null})
{
 const ids=[...new Set(target.recommendedItemId?[target.recommendedItemId]:target.preferredLegendaryItemIds??[])];
 return <div className="equipmentSources">{ids.length?ids.map(id=>{
  const offers=catalog?equipmentOffersForItem(id,catalog,powerLevel):[];
  const unique=offers.filter((offer,index)=>offers.findIndex(other=>other.shop===offer.shop&&other.rotation===offer.rotation&&other.price===offer.price&&other.match===offer.match&&other.access===offer.access)===index);
  return <div key={id}><ResourceName id={id} name={catalog?.equipment[id]?.name??id}/>{unique.length?unique.map(offer=><small key={offer.id}>{offer.shop} · {offer.rotation} · <ResourceText text={offer.price}/>{offer.match==="pool"?" · Random item pool":" · Exact catalog item"}{offer.adRefresh?" · Ad refresh":""}{offer.access==="unknown"?" · Check access":""}</small>):<small>No verified shop route{catalog?" for your account":" — catalog unavailable"}.</small>}</div>;
 }):<small>Item target unresolved</small>}<small>Check current stock in-game.</small></div>;
}
