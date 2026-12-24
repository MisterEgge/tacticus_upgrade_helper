import test from "node:test";
import assert from "node:assert/strict";
import {createElement as h,Fragment} from "react";
import {JSDOM} from "jsdom";
import {AppRouterContext,type AppRouterInstance} from "next/dist/shared/lib/app-router-context.shared-runtime.js";
import CampaignSection,{CampaignClears,CampaignFooter} from "../app/campaigns/CampaignSection";
import ViewTabs from "../app/components/ViewTabs";

test("campaign tabs show independent verified, saved and newly toggled clears",async t=>{
 const dom=new JSDOM("<body></body>",{url:"http://localhost/campaigns"});
 const previous=new Map<string,PropertyDescriptor|undefined>();
 for(const key of ["window","self","document","navigator","HTMLElement","Node","MutationObserver","Event","localStorage"]){
  previous.set(key,Object.getOwnPropertyDescriptor(globalThis,key));
  Object.defineProperty(globalThis,key,{configurable:true,value:dom.window[key as keyof typeof dom.window]});
 }
 const {render,fireEvent,cleanup,act}=await import("@testing-library/react");
 t.after(async()=>{
  await act(async()=>{cleanup();});
  dom.window.close();
  for(const [key,value] of previous)if(value)Object.defineProperty(globalThis,key,value);else Reflect.deleteProperty(globalThis,key);
 });
 const first={title:"Campaign",confirmed:true,saved:false};
 const second={title:"Campaign Elite",confirmed:false,saved:false};
 const normal={title:"Event · Normal",confirmed:false,saved:false};
 const extremis={title:"Event · Extremis",confirmed:false,saved:true};
 const shared={cookie:"clears",children:"Goals"};
 const tabs=[
  {label:"Campaign",footer:h(CampaignFooter,{first,second}),content:h(Fragment,null,
   h(CampaignSection,{...shared,name:"Campaign",clear:first,mode:"Regular",finalBattle:75}),
   h(CampaignSection,{...shared,name:"Campaign",clear:second,mode:"Elite",finalBattle:40}))},
  {label:"Event",footer:h(CampaignFooter,{first:normal,second:extremis,event:true}),content:h(Fragment,null,
   h(CampaignSection,{...shared,name:normal.title,clear:normal,mode:"Normal"}),
   h(CampaignSection,{...shared,name:extremis.title,clear:extremis,mode:"Extremis"}))}
 ];
 const router={refresh(){}} as AppRouterInstance;
 const view=render(h(AppRouterContext.Provider,{value:router},h(CampaignClears,{children:h(ViewTabs,{tabs,label:"Campaigns",defaultTab:"Campaign"})})));
 const labels=()=>Array.from(view.container.querySelectorAll(".campaignFooter > span"),node=>node.textContent);
 assert.deepEqual(labels(),["Normal✓","Elite","Normal","Extremis✓"]);
 assert.ok(view.getByRole("switch",{name:"Campaign Fully Cleared"}).hasAttribute("disabled"));
 fireEvent.click(view.getByRole("switch",{name:"Campaign Elite Fully Cleared"}));
 fireEvent.click(view.getAllByRole("tab")[1]!);
 fireEvent.click(view.getByRole("switch",{name:"Event · Normal Fully Cleared"}));
 assert.deepEqual(labels(),["Normal✓","Elite✓","Normal✓","Extremis✓"]);
 fireEvent.click(view.getByRole("switch",{name:"Event · Extremis Fully Cleared"}));
 assert.deepEqual(labels(),["Normal✓","Elite✓","Normal✓","Extremis"]);
});
