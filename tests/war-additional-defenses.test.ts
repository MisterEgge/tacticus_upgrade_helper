import assert from "node:assert/strict";
import test from "node:test";
import {createElement} from "react";
import {JSDOM} from "jsdom";
import WarDefensePlanner from "../app/war-defense/WarDefensePlanner";

test("shows owned defense options beyond five and lets one replace a compatible slot",async suite=>{
 const dom=new JSDOM("<html><body></body></html>",{url:"http://localhost/"});
 const descriptors=new Map<string,PropertyDescriptor|undefined>();
 for(const key of ["window","self","document","navigator","HTMLElement","Node","Event","MutationObserver","localStorage"]){
  descriptors.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
  Object.defineProperty(globalThis,key,{configurable:true,value:dom.window[key as keyof typeof dom.window]});
 }
 const {render,fireEvent,cleanup,act}=await import("@testing-library/react");
 suite.after(async()=>{
  await act(async()=>cleanup());dom.window.close();
  for(const [key,descriptor] of descriptors){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else Reflect.deleteProperty(globalThis,key);}
 });
 const teams=Array.from({length:6},(_,teamIndex)=>{
  const members=Array.from({length:5},(_,memberIndex)=>{
   const name=`Hero ${teamIndex+1}-${memberIndex+1}`;
   return {id:name,name,icon:undefined,rank:12,rarity:"Epic",progressionIndex:11,activeLevel:35,passiveLevel:35,items:[]};
  });
  return {
   name:`Defense lineup ${teamIndex+1}`,tier:teamIndex<2?"gold" as const:"silver" as const,
   ...(teamIndex<5?{slot:teamIndex}:{}),core:members.map(member=>member.name),flex:[],
   used:100,wins:80,evidence:"observed-lineup" as const,metric:"hold-rate" as const,
   members,fieldable:true,missing:[],
  };
 });
 const view=render(createElement(WarDefensePlanner,{teams,offenseTeams:[],ownedCharacterIds:teams.flatMap(team=>team.members.map(member=>member.id))}));
 assert.ok(view.getByRole("heading",{name:"6 available defense lineups"}));
 const options=view.getByText("Other owned defense lineups (1)");
 fireEvent.click(options);
 const select=view.getByLabelText("Use Defense lineup 6 in a defense slot");
 assert.equal(select.querySelectorAll("option").length,6);
 fireEvent.change(select,{target:{value:"4"}});
 assert.ok(view.getByRole("region",{name:"Defense lineup 6"}));
 assert.ok(view.getByRole("heading",{name:"Other owned defense lineups (1)"}));
 fireEvent.click(view.getByRole("region",{name:"Defense lineup 6"}).querySelector("summary")!);
 assert.ok(view.getAllByText(/Observed exact five-character defense: 100 attempts · 80.0% holds/).length>0);
});
