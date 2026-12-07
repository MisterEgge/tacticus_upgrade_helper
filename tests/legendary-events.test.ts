import assert from "node:assert/strict";
import test from "node:test";
import {readFile} from "node:fs/promises";
import {incompleteLegendaryEvents,lreFactionFit,lrePlanningNames,planLegendaryEvents,type LegendaryEventBattle,type LegendaryEventLane,type LegendaryEventProgress,type LreCharacter} from "../src/domain/legendaryEvents";

const battle=(overrides:Partial<LegendaryEventBattle>={}):LegendaryEventBattle=>({objectives:[],disallowedFactions:[],...overrides});
const lane=(id:number,name:string,scores:number[],config:LegendaryEventBattle=battle()):LegendaryEventLane=>({
 id,name,battleConfigs:scores.map(()=>config),progress:scores.map(highScore=>({highScore,objectivesCleared:[],encounterPoints:0}))
});
const event=(id:string,lanes:LegendaryEventLane[],currentEvent?:{run?:number}|null):LegendaryEventProgress=>({id,lanes,...(currentEvent===undefined?{}:{currentEvent})});

test("unfinished LRE progress stays available between runs; completed and invalid events are excluded",()=>{
 const entries=[
  event("active",[lane(1,"Alpha",[12,0]),lane(2,"Beta",[0])],{run:2}),
  event("between-runs",[lane(1,"Alpha",[12,0])],null),
  event("finished",[lane(1,"Alpha",[12,10])],{run:3}),
  event("missing-config",[lane(1,"Alpha",[])],{run:1})
 ];
 const unfinished=incompleteLegendaryEvents(entries);
 assert.deepEqual(unfinished.map(item=>[item.event.id,item.remainingBattles]),[["active",2],["between-runs",1]]);
 const plan=planLegendaryEvents([entries[1]!],[],[],{});
 assert.equal(plan[0]!.run,null);
});

test("known LRE reward IDs have readable names when the character catalog is behind",()=>{
 const entries=["astarLysander","lostaBile"].map(id=>event(id,[lane(1,"Alpha",[12,0])],null));
 const plans=planLegendaryEvents(entries,[],[],{});
 assert.deepEqual(plans.map(item=>item.character),["Lysander","Fabius Bile"]);
});

test("LRE plans expose each mission's recorded score, encounter points, and cleared objectives",()=>{
 const config=battle({objectives:[
  {objectiveType:"Trait",objectiveTarget:"Flying",score:100},
  {objectiveType:"Faction",objectiveTarget:"Ultramarines",score:50}
 ]});
 const missionLane:LegendaryEventLane={
  ...lane(1,"Alpha",[42,0],config),
  progress:[
   {objectivesCleared:[0,1],highScore:42,encounterPoints:38},
   {objectivesCleared:[],highScore:0,encounterPoints:0}
  ]
 };
 const plan=planLegendaryEvents([event("progress",[missionLane],{run:1})],[],[],{});
 assert.deepEqual(plan[0]!.lanes[0]!.missions,[
  {number:1,highScore:42,encounterPoints:38,objectivesCleared:2,totalObjectives:2},
  {number:2,highScore:0,encounterPoints:0,objectivesCleared:0,totalObjectives:2}
 ]);
});

test("event candidate ranks use exact track bonus matches and preserve unverified catalog entries",()=>{
 const characters:LreCharacter[]=[
  {id:"match",name:"Trait match",faction:"Ultramarines",traits:["Flying"]},
  {id:"guide",name:"LRE guide",faction:"Black Legion",traits:[]},
  {id:"unknown",name:"New faction",faction:"New Faction",traits:[]},
  {id:"blocked",name:"Blocked",faction:"Orks",traits:["Flying"]}
 ];
 const track=battle({disallowedFactions:["Orks"],objectives:[
  {objectiveType:"Trait",objectiveTarget:"Flying",score:200},
  {objectiveType:"Faction",objectiveTarget:"Ultramarines",score:100},
  {objectiveType:"MaxHits",objectiveTarget:"2",score:50}
 ]});
 const plans=planLegendaryEvents(
  [event("reward",[lane(1,"Alpha",[0],track)],{run:1})],
  characters,
  [{id:"match",rank:10,xpLevel:35,abilities:[{level:26},{level:17}]}],
  {"LRE guide":{priority:80,modes:["LRE"]}}
 );
 const candidates=plans[0]!.lanes[0]!.candidates;
 assert.deepEqual(candidates.map(candidate=>candidate.id),["match","guide","unknown"]);
 assert.equal(candidates[0]!.matchScore,300);
 assert.deepEqual(candidates[0]!.matchReasons,["Trait: Flying","Faction: Ultramarines"]);
 assert.equal(candidates[0]!.rank,10);
 assert.equal(candidates[0]!.activeLevel,26);
 assert.equal(candidates[2]!.factionFit,"unknown");
 assert.deepEqual(plans[0]!.lanes[0]!.objectives.map(objective=>objective.label),[
  "Trait bonus: Flying · 200 points","Faction bonus: Ultramarines · 100 points","Stay at or below 2 hits · 50 points"
 ]);
 assert.deepEqual(plans[0]!.lanes[0]!.recommendations.map(candidate=>candidate.id),["match","guide"]);
});

test("faction exclusions use specific event rules without hiding unmapped factions",()=>{
 assert.equal(lreFactionFit("Ultramarines",["AdeptusAstartes"]),"blocked");
 assert.equal(lreFactionFit("Astra Militarum",["AstraMilitarum"]),"blocked");
 assert.equal(lreFactionFit("Necrons",["AstraMilitarum"]),"allowed");
 assert.equal(lreFactionFit("Uncatalogued Faction",["AstraMilitarum"]),"unknown");
 assert.equal(lreFactionFit("Uncatalogued Faction",[]),"allowed");
});

test("LRE candidate generation considers every catalog character, including new unmapped entries",async()=>{
 const source=JSON.parse(await readFile("data/character_catalog.json","utf8")) as {characters:LreCharacter[]};
 const track=battle({disallowedFactions:["Orks"]});
 const plans=planLegendaryEvents([event("reward",[lane(1,"Alpha",[0],track)],{run:1})],source.characters,[],{});
 const candidates=new Set(plans[0]!.lanes[0]!.candidates.map(candidate=>candidate.id));
 for(const character of source.characters){
  const fit=lreFactionFit(character.faction,track.disallowedFactions);
  assert.equal(candidates.has(character.id),fit!=="blocked",`${character.name} should remain visible unless explicitly excluded`);
 }
});

test("LRE planning adds current event recommendations and the general LRE guide list",()=>{
 const characters:LreCharacter[]=[
  {id:"match",name:"Trait match",faction:"Ultramarines",traits:["Flying"]},
  {id:"other",name:"Other",faction:"Necrons",traits:[]}
 ];
 const priorities={"Guide":{priority:80,modes:["LRE"]}};
 const names=lrePlanningNames(
  [event("reward",[lane(1,"Alpha",[0],battle({objectives:[{objectiveType:"Trait",objectiveTarget:"Flying",score:100}]}))],{run:1})],
  characters,[{id:"match",rank:10,xpLevel:35,abilities:[]}],priorities
 );
 assert.deepEqual([...names].sort(),["Guide","Trait match"]);
 const betweenRuns=lrePlanningNames(
  [event("reward",[lane(1,"Alpha",[0],battle({objectives:[{objectiveType:"Trait",objectiveTarget:"Flying",score:100}]}))],null)],
  characters,[{id:"match",rank:10,xpLevel:35,abilities:[]}],{}
 );
 assert.deepEqual([...betweenRuns],[]);
});
