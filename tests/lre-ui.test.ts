import assert from "node:assert/strict";
import test from "node:test";
import {act,createElement} from "react";
import {JSDOM} from "jsdom";
import {AppRouterContext,type AppRouterInstance} from "next/dist/shared/lib/app-router-context.shared-runtime.js";
import LrePlanner from "../app/lre/LrePlanner";
import type {LreCandidate,LreEventPlan} from "../src/domain/legendaryEvents";
import type {ReallocationProps} from "../app/reallocation/ReallocationPlanner";

const candidate=(id:string,name:string):LreCandidate=>({
 id,name,faction:"Ultramarines",owned:true,rank:9,xpLevel:35,activeLevel:26,passiveLevel:17,
 factionFit:"allowed",lreFocus:true,priority:80,matchScore:100,matchReasons:["Trait: Flying"]
});
const event=(key:string,name:string,pick:LreCandidate,run:number|null=1):LreEventPlan=>({
 key,characterId:"eventTarget",character:name,run,remainingBattles:2,
 lanes:[{id:1,name:"Alpha",remainingBattles:2,nextBattle:3,disallowedFactions:["Orks"],objectives:[{label:"Trait bonus: Flying · 100 points",score:100}],
  missions:[{number:1,highScore:42,encounterPoints:39,objectivesCleared:2,totalObjectives:3},{number:2,highScore:0,encounterPoints:0,objectivesCleared:0,totalObjectives:3}],
  candidates:[pick],recommendations:[pick]}]
});
const gearContext:ReallocationProps={
 units:[],targets:[],characters:[],equipment:{},raidNames:[],raidOptions:[],campaignNames:[],campaignUnknown:[],
 focus:{},defenseTeams:[],offenseTeams:[],planningPreferences:{version:1,modes:["campaign","raid","war"],characters:[]},planningRoles:{}
};

test("LRE page switches events and shows separate character and setup views",async suite=>{
 const dom=new JSDOM("<html><body></body></html>",{url:"http://localhost/"});
 const descriptors=new Map<string,PropertyDescriptor|undefined>();
 for(const key of ["window","self","document","navigator","HTMLElement","Node","Event","MutationObserver","localStorage"]){
  descriptors.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
  Object.defineProperty(globalThis,key,{configurable:true,value:dom.window[key as keyof typeof dom.window]});
 }
 const {render,fireEvent,waitFor,cleanup}=await import("@testing-library/react");
 const router:AppRouterInstance={bfcacheId:"test",back(){},forward(){},push(){},replace(){},prefetch(){},refresh(){}};
 suite.after(async()=>{await act(async()=>cleanup());dom.window.close();for(const [key,descriptor]of descriptors){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else Reflect.deleteProperty(globalThis,key);}});
 const view=render(createElement(AppRouterContext.Provider,{value:router},createElement(LrePlanner,{
  events:[event("first","First Event",candidate("one","First Pick"),null),event("second","Second Event",candidate("two","Second Pick"))],
  gearContext
 })));
 assert.ok(view.getByRole("heading",{name:"First Event"}));
 assert.ok(view.getByRole("option",{name:"First Event · unfinished"}));
 assert.ok(view.getByText(/No active run; showing saved unfinished progress\./));
 assert.ok(view.getAllByText("First Pick").length>0);
 fireEvent.click(view.getByText("Mission progress: 1 of 2 scored"));
 assert.ok(view.getByText("Mission 1: High score 42 · Encounter points: 39 · Objectives cleared: 2/3"));
 assert.ok(view.getByText("Mission 2: No high score recorded · Encounter points: 0 · Objectives cleared: 0/3"));
 fireEvent.change(view.getByLabelText("Unfinished event"),{target:{value:"second"}});
 assert.ok(view.getByRole("heading",{name:"Second Event · run 1"}));
 assert.ok(view.getByText(/Run 1 is active\./));
 assert.ok(view.getAllByText("Second Pick").length>0);
 fireEvent.click(view.getByRole("tab",{name:/Upgrades \/ setup/}));
 await waitFor(()=>assert.ok(view.getByRole("heading",{name:"Owned characters who can enter an unfinished track"})));
 assert.ok(view.getAllByText("Second Pick").length>0);
 assert.ok(view.getByText("No gear transfers recommended."));
});
