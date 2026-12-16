import assert from "node:assert/strict";
import test from "node:test";
import {createElement} from "react";
import {JSDOM} from "jsdom";
import ReallocationPlanner,{type ReallocationProps} from "../app/reallocation/ReallocationPlanner";
import {WAR_PLAN_STORAGE_KEY} from "../src/domain/warBadgeTargets";
import {CAMPAIGN_THREE_STAR_EVENT,campaignThreeStarStorageKey} from "../src/domain/campaigns";

test("gear transfers prefer the lower-priority donor and follow saved War selections when focus changes",async suite=>{
 const dom=new JSDOM("<!doctype html><html><body></body></html>",{url:"http://localhost/"});
 const descriptors=new Map<string,PropertyDescriptor|undefined>();
 for(const key of ["window","self","document","navigator","HTMLElement","Node","Event","MutationObserver","localStorage"]){descriptors.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{configurable:true,value:dom.window[key as keyof typeof dom.window]});}
 const {render,fireEvent,cleanup,act,within}=await import("@testing-library/react");
 suite.after(async()=>{await act(async()=>cleanup());dom.window.close();for(const [key,descriptor] of descriptors){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else Reflect.deleteProperty(globalThis,key);}});
 const props:ReallocationProps={
  units:[{id:"aesoth",name:"Aesoth",rarity:"Legendary",items:[{slotId:"Slot1",id:"legendary",rarity:"Legendary",level:1}]},{id:"maladus",name:"Maladus",rarity:"Legendary",items:[{slotId:"Slot1",id:"legendary",rarity:"Legendary",level:3}]},{id:"raid",name:"Raid",rarity:"Legendary",items:[{slotId:"Slot1",id:"epic",rarity:"Epic",level:9}]}],
  targets:[{character:"Raid",characterId:"raid",slotId:"Slot1",itemId:"legendary",minimumLevel:1,inventoryReady:false}],
  characters:[{id:"aesoth",name:"Aesoth",faction:"Allowed",equipment:["I_Crit"]},{id:"maladus",name:"Maladus",faction:"Allowed",equipment:["I_Crit"]},{id:"raid",name:"Raid",faction:"Allowed",equipment:["I_Crit"]}],
  equipment:{legendary:{name:"Legendary pistol",type:"I_Crit",rarity:"Legendary",allowedFactions:["Allowed"]},epic:{name:"Epic pistol",type:"I_Crit",rarity:"Epic",allowedFactions:["Allowed"]}},
  raidNames:["Raid"],raidOptions:["Aesoth"],campaignNames:[],campaignUnknown:[],focus:{},offenseTeams:[],
  defenseTeams:Array.from({length:6},(_,index)=>({name:`Team ${index}`,used:1,members:[{name:index===0?"Maladus":`Other ${index}`}]}))
 };
 const view=render(createElement(ReallocationPlanner,props));
 const transfers=()=>within(view.getByRole("region",{name:"Suggested gear transfers"}));
 assert.ok(transfers().getByRole("group",{name:"Transfer from Aesoth to Raid"}));
 assert.equal(view.queryByText("Maladus"),null);
 assert.equal(view.queryByText(/Keep equipped|Protected gear|Why it stays/),null);
 dom.window.localStorage.setItem(WAR_PLAN_STORAGE_KEY,JSON.stringify({defense:["Team 1","Team 2","Team 3","Team 4","Team 5","Team 0"]}));
 await act(async()=>{dom.window.dispatchEvent(new dom.window.Event("focus"));});
 assert.ok(transfers().getByText("Maladus"));
 assert.ok(transfers().getByText("Raid"));
 assert.ok(transfers().getByText("Epic pistol"));
 assert.equal(transfers().queryByText("Aesoth"),null);
 assert.equal(transfers().getAllByRole("listitem").length,1);
 assert.equal(transfers().queryByRole("table"),null);
 assert.ok(transfers().getByRole("group",{name:"Transfer from Maladus to Raid"}));
 const replacement=within(transfers().getByRole("group",{name:"Replace equipment in Slot 1"}));
 assert.ok(replacement.getByRole("img",{name:"Epic"}));
 assert.ok(replacement.getByRole("img",{name:"Legendary"}));
 assert.equal(view.queryByText(/Keep equipped|Protected gear|Why it stays/),null);
 assert.doesNotMatch(view.container.textContent!,/Move details|assigned once|Apply these moves|Lower priority ·/);
 const card=transfers().getByRole("group",{name:"Transfer from Maladus to Raid"});
 assert.deepEqual([...card.children].map(child=>child.querySelector("strong,small")?.textContent),["Upgrade","Replace","Take from"]);
 view.rerender(createElement(ReallocationPlanner,{...props,campaignNames:["Maladus"],planningScores:{Raid:43000,Maladus:0,Aesoth:43000}}));
 assert.ok(transfers().getByText("No gear transfers recommended."));
 view.rerender(createElement(ReallocationPlanner,props));
 assert.ok(transfers().getByRole("group",{name:"Transfer from Maladus to Raid"}));

 const helperPlan: ReallocationProps = {
  ...props,
  units: [{...props.units[1]!,name:"Jain Zar"},props.units[2]!],
  raidNames:[],
  defenseTeams:[{name:"War team",used:1,members:[{name:"Raid"}]}],
  planningPreferences:{version:1,modes:["campaign","war"],characters:[]},
  campaignHelperGoals:{"Jain Zar":[{campaign:"Saim-Hann",finalBattle:40}]},
 };
 view.rerender(createElement(ReallocationPlanner,helperPlan));
 assert.ok(transfers().getByText("No gear transfers recommended."));
 for(const [mission, canDonate] of [[39,false],[40,true],[39,false]] as const){
  await act(async()=>{
   dom.window.localStorage.setItem(campaignThreeStarStorageKey("Saim-Hann"),String(mission));
   dom.window.dispatchEvent(new dom.window.Event(CAMPAIGN_THREE_STAR_EVENT));
  });
  assert.equal(Boolean(transfers().queryByRole("group",{name:"Transfer from Jain Zar to Raid"})),canDonate);
 }
 dom.window.localStorage.setItem(campaignThreeStarStorageKey("Saim-Hann"),"40");
 await act(async()=>{dom.window.dispatchEvent(new dom.window.Event("focus"));});
 view.rerender(createElement(ReallocationPlanner,{
  ...helperPlan,defenseTeams:[{name:"War team",used:1,members:[{name:"Raid"},{name:"Jain Zar"}]}],
 }));
 assert.ok(transfers().getByText("No gear transfers recommended."));
});
