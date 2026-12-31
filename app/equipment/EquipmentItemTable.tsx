"use client";
import {useState,type ReactNode} from "react";
import {CharacterPortrait} from "../components/CharacterName";
import ResourceName from "../components/ResourceName";

type Member={slot:{character:string;characterId?:string;slotId:string;itemRarity?:string}};
type Item={id:string;name:string;members:Member[];cells:ReactNode};
type SortKey="Slot"|"Item";
const compare=new Intl.Collator("en",{numeric:true,sensitivity:"base"}).compare;
const slotNumber=(id:string)=>id.replace(/^Slot/,"");

function ItemRow({item,slots,showRarity}:{item:Item;slots:string[];showRarity:boolean}){
 const recipients=Map.groupBy(item.members,({slot})=>slot.characterId??slot.character);
 return <tr className="gearLine">
  <td>{slots.map(slotNumber).join(", ")}</td>
  <td><ResourceName id={item.id} name={item.name}/>{showRarity&&<small>{item.members[0]?.slot.itemRarity}</small>}</td>
  <td>{item.members.length}</td>
  <td className="gearPeople"><div>
   {[...recipients].map(([key,members])=>{
    const recipient=members[0]!.slot;
    const title=[recipient.character,...members.map(({slot})=>"Slot "+slotNumber(slot.slotId))].join(" · ");
    return <CharacterPortrait key={key} id={recipient.characterId} name={recipient.character} title={title}/>;
   })}
  </div></td>
  {item.cells}
 </tr>;
}

export default function EquipmentItemTable({items,label,headers}:{items:Item[];label:string;headers:string[]}){
 const [sort,setSort]=useState<{key:SortKey;descending:boolean}>({key:"Slot",descending:false});
 const showRarity=new Set(items.map(item=>item.members[0]?.slot.itemRarity)).size>1;
 const rows=items.map(item=>({item,slots:[...new Set(item.members.map(m=>m.slot.slotId))].sort(compare)}));
 rows.sort((a,b)=>{
  const slot=compare(a.slots[0]??"",b.slots[0]??"");
  const name=compare(a.item.name,b.item.name);
  const direction=sort.descending?-1:1;
  return (sort.key==="Slot"?slot*direction||name:name*direction||slot)||compare(a.item.id,b.item.id);
 });
 return <table className="gearList" aria-label={label}>
  <thead><tr>
   {(["Slot","Item"] as const).map(key=><th scope="col" key={key} aria-sort={sort.key===key?(sort.descending?"descending":"ascending"):"none"}>
    <button type="button" onClick={()=>setSort({key,descending:sort.key===key&&!sort.descending})}>
     {key}<span aria-hidden="true">{sort.key!==key?"↕":sort.descending?"↓":"↑"}</span>
    </button>
   </th>)}
   <th scope="col">{headers[0]}</th>
   <th scope="col" className="gearPeople">For</th>
   {headers.slice(1).map(header=><th scope="col" key={header} className={header==="Shop"?"gearShop":undefined}>{header}</th>)}
  </tr></thead>
  <tbody>{rows.map(row=><ItemRow showRarity={showRarity} key={row.item.id} {...row}/>)}</tbody>
 </table>;
}
