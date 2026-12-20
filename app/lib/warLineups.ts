import {getAccountWarDefense,warDefenseEvidence} from "./warDefensePlan";
import {RAID_MACHINES} from "../../src/domain/raidMachine";
import {buildDistinctOffenseTeams,uniqueWarTeamIndexes,type OffenseCore} from "../../src/domain/warTeams";
import {buildWarRosterLineups} from "../../src/domain/warRosterLineups";
import {warTierMinimumRank} from "../../src/domain/warReadiness";
import {readFile} from "node:fs/promises";
import type {Report} from "./report";
import type {CatalogCharacter} from "./catalog";
import {cache} from "react";

export type FullLineup={name:string;members:string[];core?:string[];flex?:Array<{name?:string;id?:string;used:number;win?:number;wins?:number}>;used:number;wins:number;defense?:number;win?:number;score:number;evidence?:"core-flex"|"observed-lineup"|undefined;metric?:"clear-rate"|"hold-rate"|undefined;machineId?:string|undefined;machineName?:string|undefined;sourceUrl?:string|undefined;reasons?:string[];priority?:number;tier?:"gold"|"silver";slot?:number};type Plan={teams?:OffenseCore[];validatedFullLineups?:FullLineup[]};
type AssignedDefenseLineup=FullLineup&{tier:"gold"|"silver";slot:number};
type Observation={name:string;members:string[];memberNames:string[];machineId:string;machineName:string;attempts:number;wins:number;rate:number};
type ObservationPlan={importedAt:string;attack:{lineups:Observation[];edition:string;importedAt:string};defend:{lineups:Observation[];edition:string;importedAt:string}};

export const getWarLineups=cache(async (report:Report,catalog:{characters:CatalogCharacter[]})=>{
 const [offensePlan,defensePlan,observations]=await Promise.all([
  readFile("config/war_offense_teams.json","utf8").then(text=>JSON.parse(text) as Plan),
  readFile("config/war_defense_teams.json","utf8").then(text=>JSON.parse(text) as Plan),
  readFile("config/war_lineup_observations.json","utf8").then(text=>JSON.parse(text) as ObservationPlan),
 ]);
 const byName=new Map(report.roster.map(unit=>[unit.name,unit]));
 const byId=new Map(report.roster.map(unit=>[unit.id,unit]));
 const metadata=new Map(catalog.characters.map(character=>[character.id,character]));
 const machineIds=new Set<string>(RAID_MACHINES.map(machine=>machine.id));
 const roster=report.roster.filter(unit=>!machineIds.has(unit.id)).map(unit=>({...unit,traits:metadata.get(unit.id)?.traits??[]}));
 const buildFallback=(lineup:ReturnType<typeof buildWarRosterLineups>[number])=>({
  ...lineup,name:lineup.members.join(" / "),core:lineup.members,used:0,wins:0,score:0,flex:[],
 });
 const observedDefense=getAccountWarDefense(report).map(lineup=>({...lineup,score:lineup.confidence}));
 const emptyDefenseSlots=(["gold","gold","silver","silver","silver"] as const)
  .flatMap((tier,slot)=>observedDefense.some(team=>team.slot===slot)?[]:[{tier,slot}]);
 const defenseFallback=buildWarRosterLineups(roster,new Set(observedDefense.flatMap(team=>team.memberIds)),
  emptyDefenseSlots.map(slot=>slot.tier),warDefenseEvidence.cores.flatMap(group=>[
   {ids:group.core,used:group.used},
   ...group.flex.map(flex=>({ids:[...group.core,flex.id],used:flex.used})),
  ])).map((lineup,index)=>({...buildFallback(lineup),...emptyDefenseSlots[index]!}));
 const fallbackDefenseNames=new Set(defenseFallback.flatMap(team=>team.members));
 const defense:AssignedDefenseLineup[]=[...observedDefense.map(team=>({...team,flex:team.flex.filter(choice=>!fallbackDefenseNames.has(byId.get(choice.id)?.name??""))})),...defenseFallback];
 const occupiedDefenseKeys=new Set(defense.map(team=>team.members.slice().sort().join("|")));
 const exactDefense:FullLineup[]=[
  ...observations.defend.lineups.map(lineup=>({
   name:lineup.name,members:lineup.members.map(id=>byId.get(id)?.name??""),
   used:lineup.attempts,wins:lineup.wins,score:lineup.rate*10,
   evidence:"observed-lineup" as const,metric:"hold-rate" as const,
   machineId:lineup.machineId,machineName:lineup.machineName,
   sourceUrl:"https://terminusmaximus.com/guild-wars/defend/",
  })),
  ...(defensePlan.validatedFullLineups??[]).map(lineup=>({...lineup,core:lineup.members,evidence:"observed-lineup" as const,metric:"hold-rate" as const,sourceUrl:"https://tacticus.xyz/"})),
 ].filter(lineup=>lineup.members.length===5&&lineup.members.every(Boolean)&&lineup.members.every(name=>byName.has(name)))
  .filter(lineup=>{
   const key=lineup.members.slice().sort().join("|");
   if(occupiedDefenseKeys.has(key))return false;
   occupiedDefenseKeys.add(key);
   return true;
  })
  .map(lineup=>({...lineup,core:lineup.members,flex:[]}));

 const offenseCores=buildDistinctOffenseTeams(offensePlan.teams??[],new Set(byName.keys()));
 const importedOffense=observations.attack.lineups.map(lineup=>({
  name:lineup.members.map((id,index)=>byId.get(id)?.name??lineup.memberNames[index]??"").join(" / "),
  members:lineup.members.map((id,index)=>byId.get(id)?.name??lineup.memberNames[index]??""),
  used:lineup.attempts,wins:lineup.wins,win:lineup.rate,score:lineup.rate*10,
  core:lineup.members.map(id=>byId.get(id)?.name??""),flex:[],
  evidence:"observed-lineup" as const,metric:"clear-rate" as const,
  machineId:lineup.machineId,machineName:lineup.machineName,
  sourceUrl:"https://terminusmaximus.com/guild-wars/attack/",
 }));
 const exactOffense=[...(offensePlan.validatedFullLineups??[]).map(lineup=>({...lineup,evidence:"observed-lineup" as const,metric:"clear-rate" as const})),...importedOffense]
  .filter(team=>team.members.length===5&&team.members.every(name=>byName.has(name)))
  .map(lineup=>({...lineup,core:lineup.members,flex:[]}));
 const observedOffense=[...offenseCores,...exactOffense].sort((a,b)=>b.wins/b.used-a.wins/a.used||b.used-a.used);
 const offenseObservations=[
  ...(offensePlan.teams??[]).flatMap(group=>[
   {names:group.core,used:group.used},
   ...group.flex.map(flex=>({names:[...group.core,flex.name],used:flex.used})),
  ]),
  ...(offensePlan.validatedFullLineups??[]).map(group=>({names:group.members,used:group.used})),
 ].map(group=>({ids:group.names.flatMap(name=>byName.get(name)?.id??[]),used:group.used}));
 offenseObservations.push(...observations.attack.lineups.map(group=>({ids:group.members,used:group.attempts})));
 const select=<T extends FullLineup>(teams:T[],limit:number)=>
  uniqueWarTeamIndexes(teams.map(team=>({...team,members:team.members.map(name=>({name}))})),limit).map(index=>teams[index]!);
 const isGold=(team:FullLineup)=>team.members.length===5&&team.members.every(name=>(byName.get(name)?.rank??-1)>=warTierMinimumRank("gold"));
 const assignedIds=(teams:FullLineup[])=>new Set(teams.flatMap(team=>team.members.map(name=>byName.get(name)!.id)));
 const goldRoster=roster.filter(unit=>unit.rank>=warTierMinimumRank("gold"));
 const goldTargets=["gold","gold"] as const;
 const observedGold=select(observedOffense.filter(isGold),goldTargets.length);
 const goldFallback=buildWarRosterLineups(goldRoster,assignedIds(observedGold),goldTargets.slice(observedGold.length),offenseObservations).map(buildFallback);
 const goldTeams=[...observedGold,...goldFallback];
 const goldNames=new Set(goldTeams.flatMap(team=>team.members));
 const remainingObserved=observedOffense.filter(team=>team.members.every(name=>!goldNames.has(name)));
 const selectedOffense=select(remainingObserved,10-goldTeams.length);
 const offenseFallback=buildWarRosterLineups(roster,assignedIds([...goldTeams,...selectedOffense]),
  Array.from({length:10-goldTeams.length-selectedOffense.length},()=>"silver" as const),offenseObservations).map(buildFallback);
 const fallbackOffenseNames=new Set(offenseFallback.flatMap(team=>team.members));
 const protectedNames=new Set([...goldNames,...fallbackOffenseNames]);
 const offense:FullLineup[]=[...goldTeams.map(team=>({...team,priority:1,flex:team.flex.filter(choice=>!protectedNames.has(choice.name)||team.members.includes(choice.name))})),
  ...remainingObserved.filter(team=>team.members.every(name=>!fallbackOffenseNames.has(name)))
   .map(team=>({...team,flex:team.flex.filter(choice=>!protectedNames.has(choice.name))})),...offenseFallback];
 return {defense,defenseOptions:[...defense,...exactDefense],offense,offensePlan,observations};
});

export async function getWarGearTeams(report:Report,catalog:{characters:CatalogCharacter[]}){
 const unitsByName=new Map(report.roster.map(unit=>[unit.name,unit]));
 const lineups=await getWarLineups(report,catalog);
 const unitsById=new Map(report.roster.map(unit=>[unit.id,unit]));
 const gearTeam=(team:FullLineup)=>{
  const unitFor=(value:string)=>unitsByName.get(value)??unitsById.get(value);
  return {name:team.name,used:team.used,priority:team.priority??0,core:team.core??[],members:team.members.flatMap(name=>{const unit=unitFor(name);return unit?[{id:unit.id,name:unit.name}]:[];}),
   flex:(team.flex??[]).flatMap(choice=>{const unit=unitFor(choice.id??choice.name??"");return unit?[{id:unit.id,name:unit.name}]:[];})};
 };
 const defenseTeams=lineups.defenseOptions.map(team=>({...gearTeam(team),...(team.tier?{tier:team.tier}:{}),...(team.slot!==undefined?{slot:team.slot}:{}),rosterBuilt:"reasons" in team}));
 const offenseTeams=lineups.offense.map(gearTeam);
 return {defenseTeams,offenseTeams};
}
