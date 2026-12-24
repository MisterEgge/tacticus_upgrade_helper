"use client";
import {useId,useRef,useState,type ReactNode} from "react";

/** Keep each view mounted so navigating between tasks preserves local controls. */
export default function ViewTabs({label,tabs,defaultTab,paired,selectedTab,onSelect}:{label:string;tabs:Array<{label:string;icon?:ReactNode;footer?:ReactNode;content:ReactNode;group?:string;faction?:string|undefined}>;defaultTab:string;paired?:boolean;selectedTab?:string;onSelect?:(tab:string)=>void}){
 const [localTab,setLocalTab]=useState(defaultTab);
 const active=selectedTab??localTab;
 const setActive=(tab:string)=>{setLocalTab(tab);onSelect?.(tab);};
 const id=useId(),buttons=useRef<Array<HTMLButtonElement|null>>([]);
 const controls=tabs.map((tab,index)=><button key={tab.label} ref={button=>{buttons.current[index]=button;}} type="button" role="tab" data-group={tab.group} data-faction={tab.faction} id={`${id}-tab-${index}`} aria-controls={`${id}-panel-${index}`} aria-selected={active===tab.label} tabIndex={active===tab.label?0:-1} onClick={()=>setActive(tab.label)} onKeyDown={event=>{
  const next=event.key==="ArrowRight"?(index+1)%tabs.length:event.key==="ArrowLeft"?(index+tabs.length-1)%tabs.length:event.key==="Home"?0:event.key==="End"?tabs.length-1:null;
  if(next!==null){event.preventDefault();setActive(tabs[next]!.label);buttons.current[next]?.focus();}
 }}>{tab.icon}{tab.footer?<><span className="viewTabTitle">{tab.label}</span>{tab.footer}</>:tab.label}</button>);
 return <div className="viewTabs"><div role="tablist" aria-label={label} className="viewTabList">
  {paired ? controls.map((button,index) => index % 2 === 0 ?
    <div className="viewTabPair" role="presentation" key={button.key}>{button}{controls[index+1]}</div> : null) : controls}
 </div>{tabs.map((tab,index)=><div key={tab.label} role="tabpanel" id={`${id}-panel-${index}`} aria-labelledby={`${id}-tab-${index}`} hidden={active!==tab.label} tabIndex={0}>{tab.content}</div>)}</div>;
}
