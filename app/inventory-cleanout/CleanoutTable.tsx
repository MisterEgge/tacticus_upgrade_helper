"use client";
import GearRarity from "../components/GearRarity";

import ViewTabs from "../components/ViewTabs";
import ResourceName,{ResourceIcon} from "../components/ResourceName";
import {useState} from "react";
import CollapsibleSection from "../components/CollapsibleSection";
import CharacterName from "../components/CharacterName";
import type {CleanoutRow} from "../../src/domain/inventoryCleanout";

const categories=[
 {type:"I_Crit",label:"Crit Item"},
 {type:"I_Block",label:"Block Item"},
 {type:"I_Defensive",label:"Defensive Item"},
 {type:"I_Booster_Crit",label:"Crit Booster"},
 {type:"I_Booster_Block",label:"Block Booster"}
];

export default function CleanoutTable({rows,reserveLocked}:{rows:CleanoutRow[];reserveLocked:boolean}) {
 const [query,setQuery]=useState("");
 const search=query.trim().toLowerCase();
 const groups=categories.map(category=>({...category,items:rows.filter(row=>row.type===category.type)}));
 const other=rows.filter(row=>!categories.some(category=>category.type===row.type));
 if(other.length)groups.push({type:"other",label:"Unclassified",items:other});
 const first=groups.find(group=>group.items.some(row=>row.scrap))??groups.find(group=>group.items.length)??groups[0]!;
 return <section className="cleanout" aria-label="Cleanout decisions">
  <div className="cleanoutTools">
   <p>Salvage only level 1 copies. Keep all leveled gear and planned replacements.</p>
   <input type="search" aria-label="Search cleanout" placeholder="Find gear or character" value={query} onChange={event=>setQuery(event.target.value)}/>
  </div>
  {rows.length?<ViewTabs label="Equipment categories" defaultTab={first.label} tabs={groups.map(({type,label,items})=>({
   label,
   icon:type==="other"?null:<ResourceIcon id={`itemsCommon_${type}`}/>,
   content:<CategoryDecisions rows={items} search={search} reserveLocked={reserveLocked}/>
  }))}/>:<p className="sub">No unequipped gear.</p>}
 </section>;
}

function CategoryDecisions({rows,search,reserveLocked}:{rows:CleanoutRow[];search:string;reserveLocked:boolean}){
 const matches=rows.filter(row=>[row.name,row.rarity,row.type,...row.recipients.filter(r=>r.owned||reserveLocked).map(r=>r.name)].some(text=>text.toLowerCase().includes(search)));
 const review=(row:CleanoutRow)=>row.status==="UNKNOWN — DO NOT SCRAP"||row.status==="SITUATIONAL — REVIEW";
 const groups=[
  {title:"Salvage",items:matches.filter(row=>row.scrap>0)},
  {title:"Keep",items:matches.filter(row=>!row.scrap&&!review(row))},
  {title:"Review before salvaging",items:matches.filter(review)}
 ];
 return <>
  {!matches.length?<p className="sub">{rows.length?"No matching gear.":"No gear in this category."}</p>:null}
  {matches.length>0&&!groups[0]!.items.length&&<p className="sub">{search?"No matching surplus.":"Nothing to salvage."}</p>}
  {groups.map(({title,items})=>{
   const total=items.reduce((n,row)=>n+(row.scrap||row.keep),0);
   return items.length?<CollapsibleSection key={title+Boolean(search)} title={title} summary={total+" "+(total===1?"copy":"copies")} defaultOpen={title==="Salvage"||!!search}>
    {items.map(row=><details className="cleanoutItem" key={row.id}>
     <summary>
      <span className="cleanoutGear"><ResourceName id={row.id} name={row.name}/><GearRarity rarity={row.rarity}/></span>
      <span className="cleanoutCounts">
       {row.scrap>0&&<strong>Salvage {row.scrap} × Lv 1</strong>}
       <span>Keep {row.keep}</span>
      </span>
     </summary>
     <div className="cleanoutDetails">
      <p>{review(row)?row.reason:row.belowMinimum?`Below your ${row.belowMinimum} minimum for spare gear.`:
       row.planned||row.ownedReserve||row.futureReserve?"Reserved for the slots below.":"No selected slot needs this variant."}</p>
      {row.stacks.map(stack=><div key={stack.level}>Level {stack.level} · Keep {stack.keep} of {stack.amount}{stack.allocated>0&&` · ${stack.allocated} planned`}</div>)}
      {!reserveLocked&&row.futureRecipients>0&&<div>Locked slots excluded · {row.futureRecipients}</div>}
      {row.recipients.filter(r=>r.owned||reserveLocked).map((r,i)=><div className="cleanoutRecipient" key={r.id+i}>
       <CharacterName id={r.id} name={r.name}/>
       <span>{r.owned?r.reason:"Locked · "+r.reason}</span>
      </div>)}
     </div>
    </details>)}
   </CollapsibleSection>:null;
  })}
 </>;
}
