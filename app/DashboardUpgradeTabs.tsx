"use client";

import Link from "next/link";
import RankBadge from "./components/RankBadge";
import CharacterName from "./components/CharacterName";
import ViewTabs from "./components/ViewTabs";
import type {CharacterRosterRow} from "./lib/characterUpgradeSummary";
import {useEffect,useState} from "react";
import {selectedWarGearGoals,type EquipmentWarTeam} from "../src/domain/equipmentGoals";
import {WAR_PLAN_STORAGE_KEY} from "../src/domain/warBadgeTargets";
import {dashboardModes,type campaignFocus,focusedUpgrades,type FocusCandidate} from "../src/domain/dashboard";
import type {PlayerPriorities} from "../src/domain/playerPriorities";
import type {ReactNode} from "react";

type OnslaughtTarget={id:string;name:string;icon?:string|undefined;rarity:string;reasons:string[]};

function CharacterList({rows,empty}:{rows:Array<{id:string;name:string;icon?:string|undefined;detail:ReactNode;tags?:string[]}>;empty:string}){
 return rows.length?<div className="dashboardActionList">{rows.map(row=><article className="dashboardActionItem" key={row.id}>
  <Link href={`/characters/${encodeURIComponent(row.id)}`}><CharacterName id={row.id} name={row.name} icon={row.icon}/></Link>
  {row.tags?.length?<div className="dashboardActionTags">{row.tags.map(tag=><span key={tag}>{tag}</span>)}</div>:null}
  <div className="dashboardActionDetail">{row.detail}</div>
 </article>)}</div>:<p className="sub">{empty}</p>;
}

type Props={
 campaignRows:ReturnType<typeof campaignFocus>;
 nextRows:CharacterRosterRow[];rows:CharacterRosterRow[];onslaughtTargets:OnslaughtTarget[];
 focused:FocusCandidate[];preferences:PlayerPriorities;raidCore:string[];
 teams:{defenseTeams:EquipmentWarTeam[];offenseTeams:EquipmentWarTeam[]};
};
export default function DashboardUpgradeTabs({campaignRows,nextRows,rows,focused,preferences,raidCore,teams,onslaughtTargets}:Props){
 const [saved,setSaved]=useState<unknown>(null);
 useEffect(()=>{
  const read=()=>{try{setSaved(JSON.parse(localStorage.getItem(WAR_PLAN_STORAGE_KEY)??"null"));}catch{setSaved(null);}};
  read();
  window.addEventListener("storage",read);
  window.addEventListener("focus",read);
  return ()=>{window.removeEventListener("storage",read);window.removeEventListener("focus",read);};
 },[]);
 const war=selectedWarGearGoals(teams.defenseTeams,teams.offenseTeams,saved);
 const modeTabs=dashboardModes(preferences).map(mode=>{
  if(mode==="campaign"){
   const list=campaignRows.slice(0,8).map(({id,name,tag,current,target})=>({
    id,name,tags:[tag],detail:<Link href={`/characters/${encodeURIComponent(id)}`}><RankBadge rank={current}/> → <RankBadge rank={target}/> 3★ goal</Link>
   }));
   return {label:"Campaigns",content:<>
    <div className="dashboardResourceLinks"><Link href="/campaigns">Campaign planner →</Link></div>
    <CharacterList rows={list} empty="No outstanding rank goals for confirmed unfinished campaigns."/>
   </>};
  }
  const label=mode==="raid"?"Raid":"War";
  const list=focusedUpgrades(focused,mode,preferences,raidCore,war).slice(0,8).map(({id,name,icon,action,tag})=>({
   id,name,icon,tags:[tag],detail:<div><Link href={action.href}>{action.kind==="rank"?<RankBadge rank={action.rank} decorative/>:null}{action.label}</Link><small>{action.detail}</small></div>
  }));
  return {label,content:<>
   <div className="dashboardResourceLinks"><Link href={mode==="raid"?"/guild-raid":"/war-defense"}>{label} planner →</Link></div>
   <CharacterList rows={list} empty={`No upgrade actions for your selected ${label} lineup.`}/>
  </>};
 });
 const badgeRows=rows.filter(row=>row.badgesNeeded).slice(0,8).map(row=>({id:row.id,name:row.name,icon:row.icon,detail:row.actions.find(action=>action.kind==="ability")?.detail??"Ability badge shortage"}));
 const orbRows=rows.filter(row=>row.orbsNeeded).slice(0,8).map(row=>({id:row.id,name:row.name,icon:row.icon,detail:row.actions.find(action=>action.kind==="ascension")?.detail??"Orb shortage"}));
 const immediateRows=nextRows.map(row=>({id:row.id,name:row.name,icon:row.icon,detail:<>{row.actions.slice(0,2).map(action=><div key={action.kind}><Link href={action.href}>{action.label}</Link><small>{action.detail}</small></div>)}</>}));
 const tabs=[
  ...modeTabs.slice(0,preferences.modes.length),
  {label:`Next (${immediateRows.length})`,content:<CharacterList rows={immediateRows} empty="No immediate upgrade actions found."/>},
  ...modeTabs.slice(preferences.modes.length),
  {label:`Onslaught (${onslaughtTargets.length})`,content:<CharacterList rows={onslaughtTargets.map(target=>({id:target.id,name:target.name,icon:target.icon,tags:[target.rarity],detail:target.reasons.slice(0,2).join(" · ")}))} empty="No current Onslaught honor targets found."/>},
  {label:`Orbs & badges (${orbRows.length+badgeRows.length})`,content:<>
   <div className="dashboardResourceLinks"><Link href="/orbs">Orb planner →</Link><Link href="/abilities">Badge budget →</Link><Link href="/onslaught">Onslaught planner →</Link></div>
   <div className="dashboardResourceColumns">
    <section aria-label="Characters needing orbs"><h3>Orbs <span>{orbRows.length}</span></h3><CharacterList rows={orbRows} empty="No immediate orb shortages." /></section>
    <section aria-label="Characters needing badges"><h3>Badges <span>{badgeRows.length}</span></h3><CharacterList rows={badgeRows} empty="No current badge shortages." /></section>
   </div>
  </>}
 ];
 return <section className="panel overviewPanel" aria-label="Account upgrade overview">
  <div className="sectionTitle"><div><h2>Upgrade focus</h2></div><Link className="viewLink" href="/characters">All characters →</Link></div>
  <ViewTabs label="Dashboard upgrade categories" defaultTab={tabs[0]!.label} tabs={tabs}/>
 </section>;
}
