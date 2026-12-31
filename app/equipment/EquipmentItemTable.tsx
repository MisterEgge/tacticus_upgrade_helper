"use client";
import {useId,useState,type ReactNode} from "react";
import CharacterName,{CharacterPortrait} from "../components/CharacterName";
import EquipmentSlot from "../components/EquipmentSlot";
import ResourceName from "../components/ResourceName";

type Member={slot:{character:string;characterId?:string;slotId:string;itemRarity?:string}};
type Item={id:string;name:string;members:Member[];cells:ReactNode;details:ReactNode};
type SortKey="Slot"|"Item";
const compare=new Intl.Collator("en",{numeric:true,sensitivity:"base"}).compare;
const slotNumber=(id:string)=>id.replace(/^Slot/,"");

function ItemRows({item,slots,columns}:{item:Item;slots:string[];columns:number}){
 const [open,setOpen]=useState(false);
 const id=useId();
 const recipients=Object.entries(Object.groupBy(item.members,({slot})=>slot.characterId??slot.character));
 return <>
  <tr className="gearLine" onClick={()=>setOpen(!open)}>
   <td>{slots.map(slotNumber).join(", ")}</td>
   <td><button type="button" aria-expanded={open} aria-controls={id}>
    <span className="gearToggle" aria-hidden="true">{open?"▾":"▸"}</span>
    <ResourceName id={item.id} name={item.name}/>
   </button></td>
   <td className="gearPeople"><div>
    {recipients.slice(0,6).map(([key,members])=>{
     const recipient=members![0]!.slot;
     return <CharacterPortrait key={key} id={recipient.characterId} name={recipient.character}/>;
    })}
    {recipients.length>6&&<span className="shopExtra" title="Open row for all recipients">+{recipients.length-6}</span>}
   </div></td>
   {item.cells}
  </tr>
  <tr hidden={!open} id={id} className="gearMore"><td colSpan={columns}>
   <ul aria-label="Recipients">
    {recipients.map(([key,members])=>{
     const recipient=members![0]!.slot;
     return <li key={key}>
      <CharacterName id={recipient.characterId} name={recipient.character}/>
      {members!.map(({slot})=><EquipmentSlot key={slot.slotId} slotId={slot.slotId}/>)}
     </li>;
    })}
   </ul>
   {item.details}
  </td></tr>
 </>;
}

export default function EquipmentItemTable({items,label,headers}:{items:Item[];label:string;headers:string[]}){
 const [sort,setSort]=useState<{key:SortKey;descending:boolean}>({key:"Slot",descending:false});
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
   <th scope="col" className="gearPeople">For</th>
   {headers.map(header=><th scope="col" key={header} className={header==="Shop"?"gearShop":undefined}>{header}</th>)}
  </tr></thead>
  {rows.map(row=><tbody key={row.item.id}><ItemRows {...row} columns={3+headers.length}/></tbody>)}
 </table>;
}
