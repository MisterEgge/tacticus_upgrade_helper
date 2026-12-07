export type LegendaryEventObjective = {objectiveType:string;objectiveTarget:string;score:number};
export type LegendaryEventBattle = {numEnemies?:number;objectives:LegendaryEventObjective[];disallowedFactions:string[]};
export type LegendaryEventBattleProgress = {objectivesCleared:number[];highScore:number;encounterPoints:number};
export type LegendaryEventLane = {id:number;name:string;battleConfigs:LegendaryEventBattle[];progress:LegendaryEventBattleProgress[]};
export type LegendaryEventProgress = {id:string;lanes:LegendaryEventLane[];currentEvent?:{run?:number}|null};
export type LreCharacter = {id:string;name:string;faction:string;traits:string[];icon?:string};
export type LreRosterUnit = {id:string;rank:number;xpLevel:number;abilities:Array<{level:number}>};
export type LreCharacterPriority = {priority?:number;modes?:string[]};
export type LreCandidate = {
 id:string;name:string;faction:string;icon?:string;owned:boolean;rank:number|null;
 xpLevel:number|null;activeLevel:number|null;passiveLevel:number|null;factionFit:"allowed"|"unknown";
 lreFocus:boolean;priority:number;matchScore:number;matchReasons:string[];
};
export type LreMissionPlan = {
 number:number;highScore:number|null;encounterPoints:number|null;objectivesCleared:number;totalObjectives:number;
};
export type LreLanePlan = {
 id:number;name:string;remainingBattles:number;nextBattle:number|null;disallowedFactions:string[];
 objectives:Array<{label:string;score:number}>;missions:LreMissionPlan[];candidates:LreCandidate[];recommendations:LreCandidate[];
};
export type LreEventPlan = {
 key:string;characterId:string;character:string;run:number|null;remainingBattles:number;lanes:LreLanePlan[];
};

const normalize=(value:string)=>value.toLowerCase().replace(/[^a-z0-9]/g,"");
const eventCharacterNames:Record<string,string>={
 tauFarsight:"Farsight",
 votanUthar:"Uthar",
 astarLysander:"Lysander",
 lostaBile:"Fabius Bile"
};
const factionCodes:Record<string,string[]>={
 "adepta sororitas":["Sisterhood"],
 "adeptus custodes":["Custodes"],
 "adeptus mechanicus":["AdeptusMechanicus"],
 "aeldari":["Aeldari"],
 "astra militarum":["AstraMilitarum"],
 "black legion":["BlackLegion"],
 "black templars":["BlackTemplars","AdeptusAstartes"],
 "blood angels":["BloodAngels","AdeptusAstartes"],
 "dark angels":["DarkAngels","AdeptusAstartes"],
 "death guard":["DeathGuard"],
 "emperor's children":["EmperorsChildren"],
 "genestealer cults":["Genestealers"],
 "necrons":["Necrons"],
 "orks":["Orks"],
 "space wolves":["SpaceWolves","AdeptusAstartes"],
 "t'au empire":["Tau"],
 "thousand sons":["ThousandSons"],
 "tyranids":["Tyranids"],
 "ultramarines":["Ultramarines","AdeptusAstartes"],
 "world eaters":["WorldEaters"]
};

function factionKeys(faction:string):string[]|null {
 const key=faction.trim().toLowerCase();
 const mapped=factionCodes[key];
 return mapped?.map(normalize)??null;
}

export function lreFactionFit(faction:string,disallowedFactions:string[]):"allowed"|"blocked"|"unknown" {
 if(!disallowedFactions.length)return "allowed";
 const banned=new Set(disallowedFactions.map(normalize));
 const keys=factionKeys(faction);
 if(!keys)return banned.has(normalize(faction))?"blocked":"unknown";
 return keys.some(key=>banned.has(key))?"blocked":"allowed";
}

function remainingBattles(lane:LegendaryEventLane):number|null {
 if(!Array.isArray(lane.battleConfigs)||!Array.isArray(lane.progress)||!lane.battleConfigs.length)return null;
 return lane.battleConfigs.reduce((remaining,_battle,index)=>remaining+((lane.progress[index]?.highScore??0)>0?0:1),0);
}

export function incompleteLegendaryEvents(events:LegendaryEventProgress[]) {
 return events.flatMap((event,index)=>{
  if(!Array.isArray(event.lanes)||!event.lanes.length)return [];
  const laneCounts=event.lanes.map(remainingBattles);
  if(laneCounts.some(count=>count===null))return [];
  const count=laneCounts.reduce<number>((total,value)=>total+(value??0),0);
  return count>0?[{event,key:`${event.id}:${index}`,remainingBattles:count}]:[];
 });
}

function nextBattle(lane:LegendaryEventLane):{number:number;battle:LegendaryEventBattle}|null {
 const index=lane.battleConfigs.findIndex((_battle,i)=>lane.progress[i]?.highScore===undefined||lane.progress[i]!.highScore<=0);
 return index<0?null:{number:index+1,battle:lane.battleConfigs[index]!};
}

function missionProgress(lane:LegendaryEventLane):LreMissionPlan[] {
 return lane.battleConfigs.map((battle,index)=>{
  const progress=lane.progress[index];
  return {
   number:index+1,highScore:progress?.highScore??null,encounterPoints:progress?.encounterPoints??null,
   objectivesCleared:progress?.objectivesCleared.length??0,totalObjectives:battle.objectives.length
  };
 });
}

function objectiveLabel(objective:LegendaryEventObjective):string {
 const target=objective.objectiveTarget;
 const score=objective.score>0?` · ${objective.score} points`:"";
 switch(normalize(objective.objectiveType)){
  case "trait":return `Trait bonus: ${target}${score}`;
  case "faction":return `Faction bonus: ${target}${score}`;
  case "nottrait":return `Avoid trait: ${target}${score}`;
  case "damagetype":return `Damage type: ${target}${score}`;
  case "notdamagetype":return `Avoid damage type: ${target}${score}`;
  case "hasrangedattack":return `Ranged attacks${score}`;
  case "hasnorangedattack":return `No ranged attacks${score}`;
  case "minhits":return `Hit at least ${target} times${score}`;
  case "maxhits":return `Stay at or below ${target} hits${score}`;
  case "acing":return `Clear all objectives${score}`;
  default:return `${objective.objectiveType}${target?`: ${target}`:""}${score}`;
 }
}

function objectiveMatches(character:LreCharacter,objective:LegendaryEventObjective):boolean {
 const target=normalize(objective.objectiveTarget);
 if(!target||objective.score<=0)return false;
 const type=normalize(objective.objectiveType);
 if(type==="trait")return character.traits.some(trait=>normalize(trait)===target);
 if(type==="faction")return (factionKeys(character.faction)??[normalize(character.faction)]).includes(target);
 return false;
}

function candidateOrder(a:LreCandidate,b:LreCandidate) {
 return b.matchScore-a.matchScore||Number(b.lreFocus)-Number(a.lreFocus)||b.priority-a.priority||
  Number(b.owned)-Number(a.owned)||a.name.localeCompare(b.name);
}

function laneCandidates(battle:LegendaryEventBattle,characters:LreCharacter[],roster:Map<string,LreRosterUnit>,priorities:Record<string,LreCharacterPriority>) {
 return characters.flatMap(character=>{
  const factionFit=lreFactionFit(character.faction,battle.disallowedFactions);
  if(factionFit==="blocked")return [];
  const matched=battle.objectives.filter(objective=>objectiveMatches(character,objective));
  const unit=roster.get(character.id),priority=priorities[character.name];
  const lreFocus=priority?.modes?.includes("LRE")??false;
  return [{
   id:character.id,name:character.name,faction:character.faction,...(character.icon?{icon:character.icon}:{}),
   owned:!!unit,rank:unit?.rank??null,xpLevel:unit?.xpLevel??null,activeLevel:unit?.abilities[0]?.level??null,passiveLevel:unit?.abilities[1]?.level??null,
   factionFit,lreFocus,priority:lreFocus?priority?.priority??0:0,
   matchScore:matched.reduce((total,objective)=>total+objective.score,0),
   matchReasons:matched.map(objective=>`${objective.objectiveType}: ${objective.objectiveTarget}`)
  }];
 }).sort(candidateOrder);
}

export function planLegendaryEvents(
 events:LegendaryEventProgress[],
 characters:LreCharacter[],
 units:LreRosterUnit[],
 priorities:Record<string,LreCharacterPriority>
):LreEventPlan[] {
 const roster=new Map(units.map(unit=>[unit.id,unit]));
 return incompleteLegendaryEvents(events).map(({event,key,remainingBattles:total})=>{
  const target=characters.find(character=>character.id===event.id);
  const lanes=event.lanes.map(lane=>{
   const remaining=remainingBattles(lane)??0,next=nextBattle(lane);
   const candidates=next?laneCandidates(next.battle,characters,roster,priorities):[];
   return {
    id:lane.id,name:lane.name,remainingBattles:remaining,nextBattle:next?.number??null,
    disallowedFactions:next?.battle.disallowedFactions??[],
    objectives:(next?.battle.objectives??[]).map(objective=>({label:objectiveLabel(objective),score:objective.score})),
    missions:missionProgress(lane),
    candidates,
    recommendations:candidates.filter(candidate=>candidate.matchScore>0||candidate.lreFocus).slice(0,8)
   };
  });
  const run=event.currentEvent?.run;
  return {key,characterId:event.id,character:target?.name??eventCharacterNames[event.id]??event.id,run:typeof run==="number"&&Number.isInteger(run)&&run>0?run:null,remainingBattles:total,lanes};
 });
}

export function lrePlanningNames(
 events:LegendaryEventProgress[],
 characters:LreCharacter[],
 units:LreRosterUnit[],
 priorities:Record<string,LreCharacterPriority>
):Set<string> {
 const names=new Set(Object.entries(priorities).filter(([,entry])=>entry.modes?.includes("LRE")).map(([name])=>name));
 for(const event of planLegendaryEvents(events,characters,units,priorities)){
  if(event.run===null)continue;
  for(const lane of event.lanes)
   for(const candidate of lane.recommendations)
    names.add(candidate.name);
 }
 return names;
}
