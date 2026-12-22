import assert from "node:assert/strict";
import test from "node:test";
import {createElement} from "react";
import {JSDOM} from "jsdom";
import CleanoutTable from "../app/inventory-cleanout/CleanoutTable";
import {inventoryCleanout} from "../src/domain/inventoryCleanout";
import shops from "../data/game/shops.json";

test("cleanout shows exact salvage counts, keeps review closed and supports search and empty states",async suite=>{
 const dom=new JSDOM("<!doctype html><html><body></body></html>",{url:"http://localhost/"});
 const descriptors=new Map<string,PropertyDescriptor|undefined>();
 for(const key of ["window","self","document","navigator","HTMLElement","Node","Event","MutationObserver","localStorage"]){descriptors.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{configurable:true,value:dom.window[key as keyof typeof dom.window]});}
 const {render,fireEvent,cleanup,act,within}=await import("@testing-library/react");
 suite.after(async()=>{await act(async()=>{cleanup();});dom.window.close();for(const [key,descriptor] of descriptors){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else Reflect.deleteProperty(globalThis,key);}});
 const character={id:"a",name:"Recipient A",faction:"ThousandSons",traits:[],equipment:["I_Block"]};
 const rows=inventoryCleanout([{id:"I_Block_R003",amount:5,level:1},{id:"I_Block_R003",amount:1,level:7},{id:"I_Block_E006",amount:2,level:1}],[{id:"a",name:"Recipient A",progressionIndex:15,items:[{slotId:"Slot2",id:"I_Block_L003",level:1}]}],[{characterId:"a",slotId:"Slot2",allocatedItemId:"I_Block_R003",allocatedLevel:7}],[character],shops.equipment);
 const view=render(createElement(CleanoutTable,{rows,reserveLocked:true}));
 const tabs=view.getAllByRole("tab");
 assert.deepEqual(tabs.map(tab=>tab.textContent),["Crit Item","Block Item","Defensive Item","Crit Booster","Block Booster"]);
 assert.equal(tabs[1]!.getAttribute("aria-selected"),"true");
 fireEvent.click(tabs[0]!);
 assert.ok(within(view.getByRole("tabpanel")).getByText("No gear in this category."));
 fireEvent.keyDown(tabs[0]!,{key:"ArrowRight"});
 const surplus=within(view.getByRole("region",{name:"Salvage"}));
 const details=surplus.getByText("Salvage 5 × Lv 1").closest("details")!;
 assert.equal(details.open,false);
 assert.ok(surplus.getByText("Keep 1"));
 fireEvent.click(details.querySelector("summary")!);
 assert.equal(details.open,true);
 assert.match(details.textContent!,/Level 7 · Keep 1 of 1 · 1 planned/);
 assert.match(details.textContent!,/Level 1 · Keep 0 of 5/);
 assert.ok(within(details).getByText("Recipient A"));
 const review=view.getByRole("button",{name:/Review before salvaging/});
 assert.equal(review.getAttribute("aria-expanded"),"false");
 fireEvent.click(review);
 assert.equal(review.getAttribute("aria-expanded"),"true");
 fireEvent.change(view.getByLabelText("Search cleanout"),{target:{value:"Recipient A"}});
 assert.equal(view.queryByRole("region",{name:"Review before salvaging"}),null);
 fireEvent.change(view.getByLabelText("Search cleanout"),{target:{value:"no such item"}});
 assert.ok(view.getByText("No matching gear."));
 view.rerender(createElement(CleanoutTable,{rows:[],reserveLocked:true}));
 assert.ok(view.getByText("No unequipped gear."));
 const types=["I_Crit","I_Block","I_Defensive","I_Booster_Crit","I_Booster_Block","Unknown"];
 const mixed=types.map(type=>({...rows[0]!,type,name:type+" fixture",belowMinimum:"Epic" as const}));
 view.rerender(createElement(CleanoutTable,{rows:mixed,reserveLocked:true}));
 fireEvent.change(view.getByLabelText("Search cleanout"),{target:{value:"fixture"}});
 for(const [index,tab] of view.getAllByRole("tab").entries()){
  fireEvent.click(tab);
  const panel=view.getByRole("tabpanel");
  assert.equal(panel.querySelectorAll("summary").length,1);
  assert.ok(within(panel).getByText(types[index]+" fixture"));
  fireEvent.click(panel.querySelector("summary")!);
  assert.ok(within(panel).getByText("Below your Epic minimum for spare gear."));
 }
 const locked=inventoryCleanout([{id:"I_Crit_E009",amount:1,level:1}],[],[],
  [{id:"fixture",name:"Future Tau",faction:"Tau",initialRarity:"Legendary",equipment:["I_Crit"]}],shops.equipment,{reserveLocked:true,minimum:"Epic"});
 view.rerender(createElement(CleanoutTable,{key:"locked",rows:locked,reserveLocked:true}));
 fireEvent.click(view.getByRole("button",{name:/Keep/}));
 fireEvent.click(view.getByText("Keep 1").closest("summary")!);
 assert.ok(view.getByText("Future Tau"));
 assert.ok(view.getByText("Locked · Temporary gear · Legendary target"));
});
