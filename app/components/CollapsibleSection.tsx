"use client";
import {useId,useState,type ReactNode} from "react";

export default function CollapsibleSection({title,summary,children,defaultOpen=true,className="",label,showToggleLabel=false,heading:Heading="h2"}:{title:ReactNode;summary?:ReactNode;children:ReactNode;defaultOpen?:boolean;className?:string;label?:string;showToggleLabel?:boolean;heading?:"h2"|"h3"})
{
 const [open,setOpen]=useState(defaultOpen);
 const id=useId();
 return <section className={`campaignInvestmentGroup collapsibleSection ${className}`} aria-label={label??(typeof title==="string"?title:undefined)}>
  <button type="button" className="campaignSectionToggle" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(value=>!value)}>
   <div><Heading>{title}</Heading>{summary?<p className="warSource">{summary}</p>:null}</div>
   <span className="campaignChevron" aria-hidden="true">{showToggleLabel?(open?"Minimize":"Show"):(open?"▴":"▾")}</span>
  </button>
  <div id={id} className="campaignSectionBody" hidden={!open}>{children}</div>
 </section>;
}
