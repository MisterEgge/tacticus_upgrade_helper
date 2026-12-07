"use client";

import {useMemo,useState} from "react";
import Link from "next/link";
import CharacterName from "../components/CharacterName";
import RankBadge from "../components/RankBadge";
import ViewTabs from "../components/ViewTabs";
import ReferenceDetails from "../components/ReferenceDetails";
import {GearTransferTable,useGearTransfers,type ReallocationProps} from "../reallocation/ReallocationPlanner";
import type {LreCandidate,LreEventPlan} from "../../src/domain/legendaryEvents";
import type {PriorityMode} from "../../src/domain/playerPriorities";

function factionName(value:string){return value.replace(/([a-z0-9])([A-Z])/g,"$1 $2");}
function candidateReason(candidate:LreCandidate){
 const reasons=[...candidate.matchReasons];
 if(candidate.lreFocus)reasons.push("LRE investment guide");
 if(candidate.factionFit==="unknown")reasons.push("Check faction restrictions");
 return reasons.length?reasons.join(" · "):"Available track candidate; no direct bonus match recorded";
}

function eventCandidates(event:LreEventPlan){
 const byId=new Map<string,LreCandidate&{tracks:string[]}>();
 for(const lane of event.lanes)for(const candidate of lane.candidates){
  if(!candidate.owned)continue;
  const existing=byId.get(candidate.id);
  if(existing){
   if(!existing.tracks.includes(lane.name))existing.tracks.push(lane.name);
   existing.matchScore=Math.max(existing.matchScore,candidate.matchScore);
   existing.matchReasons=[...new Set([...existing.matchReasons,...candidate.matchReasons])];
   existing.lreFocus ||= candidate.lreFocus;
   existing.priority=Math.max(existing.priority,candidate.priority);
   if(candidate.factionFit==="unknown")existing.factionFit="unknown";
  }else byId.set(candidate.id,{...candidate,tracks:[lane.name]});
 }
 return [...byId.values()].sort((a,b)=>b.matchScore-a.matchScore||Number(b.lreFocus)-Number(a.lreFocus)||b.priority-a.priority||a.name.localeCompare(b.name));
}

function eventGearContext(context:ReallocationProps,event:LreEventPlan):ReallocationProps{
 const targets=new Set(event.lanes.flatMap(lane=>lane.recommendations.filter(candidate=>candidate.owned).map(candidate=>candidate.name)));
 const focus={...context.focus},planningRoles={...context.planningRoles};
 for(const name of targets){
  focus[name]={...focus[name],modes:[...new Set([...(focus[name]?.modes??[]),"LRE"])]};
  planningRoles[name]=[...new Set<PriorityMode>([...(planningRoles[name]??[]),"lre"])];
 }
 const preferences=context.planningPreferences?{...context.planningPreferences,modes:["lre" as const,...context.planningPreferences.modes.filter(mode=>mode!=="lre")]}:undefined;
 return {...context,focus,planningRoles,...(preferences?{planningPreferences:preferences}:{})};
}

function CandidateRows({candidates}:{candidates:LreCandidate[]}){
 return <div className="tableWrap"><table><thead><tr><th>Character</th><th>Why this track</th><th>Roster</th></tr></thead><tbody>{candidates.map(candidate=><tr key={candidate.id}>
  <td><Link href={`/characters/${encodeURIComponent(candidate.id)}`}><CharacterName id={candidate.id} name={candidate.name} icon={candidate.icon}/></Link></td>
  <td>{candidateReason(candidate)}</td>
  <td>{candidate.owned?<><RankBadge rank={candidate.rank??undefined}/> · XP {candidate.xpLevel}</>:"Not owned"}</td>
 </tr>)}</tbody></table></div>;
}

export default function LrePlanner({events,gearContext}:{events:LreEventPlan[];gearContext:ReallocationProps}){
 const [selectedKey,setSelectedKey]=useState(events[0]!.key);
 const [query,setQuery]=useState("");
 const event=events.find(item=>item.key===selectedKey)??events[0]!;
 const allOwned=useMemo(()=>eventCandidates(event),[event]);
 const displayed=allOwned.filter(candidate=>`${candidate.name} ${candidate.faction} ${candidate.tracks.join(" ")}`.toLowerCase().includes(query.trim().toLowerCase()));
 const selectedGearContext=useMemo(()=>eventGearContext(gearContext,event),[gearContext,event]);
 const {ready,transfers}=useGearTransfers(selectedGearContext);
 return <>
  <div className="abilityViews"><label htmlFor="lre-event">Unfinished event<select id="lre-event" value={event.key} onChange={change=>setSelectedKey(change.target.value)}>{events.map(item=><option key={item.key} value={item.key}>{item.character}{item.run?` · run ${item.run}`:" · unfinished"}</option>)}</select></label>
   <p className="sub">{event.run?`Run ${event.run} is active.`:"No active run; showing saved unfinished progress."} {event.remainingBattles} unscored battles remain across the three tracks.</p>
  </div>
  <h2>{event.character}{event.run?` · run ${event.run}`:""}</h2>
  <ReferenceDetails label="How LRE picks are ranked"><p>Track access uses the event&apos;s explicit faction exclusions. Direct trait and faction bonus matches come from the synced event rules and full character catalog. Other scoring goals are shown but are not used to guess an individual character&apos;s value.</p><p>Unmapped faction data stays visible for review instead of being silently ruled out. These are suggested picks, not mandatory characters.</p></ReferenceDetails>
  <ViewTabs label="LRE planner views" defaultTab="Useful characters" tabs={[
   {label:"Useful characters",content:<div className="lreTrackList">{event.lanes.map(lane=><section className="lreTrack" key={lane.id} aria-label={`${lane.name} track`}>
    <h2>{lane.name} track</h2>{lane.nextBattle?<p className="sub">Next unscored battle: {lane.nextBattle} · {lane.remainingBattles} unscored in this track</p>:<p className="sub">Track complete.</p>}
    <details><summary>Mission progress: {lane.missions.filter(mission=>mission.highScore!==null&&mission.highScore>0).length} of {lane.missions.length} scored</summary>
     <ol>{lane.missions.map(mission=><li key={mission.number}>Mission {mission.number}: {mission.highScore!==null&&mission.highScore>0?`High score ${mission.highScore}`:"No high score recorded"} · Encounter points: {mission.encounterPoints??"—"} · Objectives cleared: {mission.objectivesCleared}/{mission.totalObjectives}</li>)}</ol>
    </details>
    {lane.nextBattle?<><p><strong>Factions excluded:</strong> {lane.disallowedFactions.length?lane.disallowedFactions.map(factionName).join(", "):"None listed"}</p>
     <p><strong>Scoring goals:</strong> {lane.objectives.length?lane.objectives.map(objective=>objective.label).join(" · "):"No goals recorded"}</p>
     {lane.recommendations.length?<CandidateRows candidates={lane.recommendations}/>:<p className="sub">No character-specific match is supported for this battle&apos;s goals yet. The available roster remains below.</p>}
     <details><summary>All {lane.candidates.length} track candidates</summary><CandidateRows candidates={lane.candidates}/></details>
    </>:null}
   </section>)}</div>},
   {label:`Upgrades / setup (${allOwned.length})`,content:<div className="lreSetup">
    <section aria-label="Equipment transfers"><h2>Possible equipment moves</h2><p className="sub">Moves prioritize owned picks for this event. Check each donor&apos;s empty slot before applying it in-game.</p>
     {ready?<GearTransferTable transfers={transfers}/>:<p role="status">Loading your saved War lineups before suggesting gear moves…</p>}
    </section>
    <section aria-label="Owned LRE characters"><h2>Owned characters who can enter an unfinished track</h2>
     <label htmlFor="lre-character-search">Filter characters<input id="lre-character-search" type="search" value={query} onChange={change=>setQuery(change.target.value)} placeholder="Search name, faction, or track"/></label>
     {displayed.length?<div className="tableWrap"><table><thead><tr><th>Character</th><th>Track fit</th><th>Rank / XP</th><th>Abilities</th><th>Guidance</th></tr></thead><tbody>{displayed.map(candidate=><tr key={candidate.id}>
      <td><Link href={`/characters/${encodeURIComponent(candidate.id)}#equipment`}><CharacterName id={candidate.id} name={candidate.name} icon={candidate.icon}/></Link></td>
      <td>{candidate.tracks.join(", ")}{candidate.factionFit==="unknown"?<small>Faction restriction needs review</small>:null}</td>
      <td><RankBadge rank={candidate.rank??undefined}/> · XP {candidate.xpLevel}</td>
      <td>A {candidate.activeLevel??"?"} / P {candidate.passiveLevel??"?"}</td>
      <td>{candidateReason(candidate)}</td>
     </tr>)}</tbody></table></div>:<p className="sub">{query?"No owned characters match this search.":"No owned characters match the unfinished tracks."}</p>}
    </section>
   </div>}
  ]}/>
 </>;
}
