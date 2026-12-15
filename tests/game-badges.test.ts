import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {JSDOM} from "jsdom";
import RankBadge from "../app/components/RankBadge";
import RarityBadge from "../app/components/RarityBadge";
import {DISPLAY_RANKS} from "../src/domain/ranks";
import RankSelect from "../app/components/RankSelect";
import AbilityIcon from "../app/components/AbilityIcon";
import manifest from "../public/abilities/manifest.json";
import {campaignEvents} from "../src/domain/campaignEvents";

test("every catalog character and required event character has both ability icons", () => {
 const catalog = JSON.parse(readFileSync("data/character_catalog.json","utf8"));
 const pairs = new Map(Object.entries(manifest.characters));
 for (const {id,name} of catalog.characters) assert.equal(pairs.get(id)?.name,name,id);
 const names = new Set([...pairs.values()].map(pair => pair.name));
 for (const name of Object.values(campaignEvents).flat()) assert.ok(names.has(name),name);
 for (const [id,pair] of pairs) {
  assert.notEqual(pair.active,pair.passive,id);
  for (const kind of ["active","passive"] as const) {
   const path = "/abilities/"+pair[kind]+".png";
   assert.equal(readFileSync("public"+path).toString("ascii",1,4),"PNG",path);
   const icon = renderToStaticMarkup(createElement(AbilityIcon,{id,kind,level:26,target:26}));
   assert.ok(icon.includes('src="'+path+'"'),id);
   assert.match(icon,/>26\/26</);
  }
 }
});

test("unknown artwork preserves the ability kind, current level and goal", () => {
 const icon = renderToStaticMarkup(createElement(AbilityIcon,{id:"synthetic",kind:"passive",level:30,target:26}));
 assert.match(icon,/aria-label="Passive · 30\/26"/);
 assert.match(icon,/>P</);
 assert.doesNotMatch(icon,/<img/);
});

test("every supported rank uses its exact pinned artwork and retains its accessible name",()=>{
 for(const [index,name] of DISPLAY_RANKS.entries()){
  for(const rank of [index,name]){
   const dom=new JSDOM(renderToStaticMarkup(createElement(RankBadge,{rank})));
   const badge=dom.window.document.querySelector('[role="img"]')!;
   assert.equal(badge.getAttribute("aria-label"),name);
   assert.equal(badge.getAttribute("title"),name);
   assert.equal(badge.textContent,"");
   assert.equal(badge.querySelector("img")!.getAttribute("src"),`/ranks/${name.split(" ")[0]!.toLowerCase()}${index%3+1}.png`);
   dom.window.close();
  }
 }
 for(const rank of [-1,DISPLAY_RANKS.length,NaN,1.5,"RESEARCHING","Legendary II",undefined]){
  const html=renderToStaticMarkup(createElement(RankBadge,{rank}));
  assert.doesNotMatch(html,/<img/);
  assert.match(html,/<span>.+<\/span>/);
 }
});

test("all rank and rarity assets match the pinned source manifests",()=>{
 for(const folder of ["ranks","rarity"]){
  const manifest=JSON.parse(readFileSync(`public/${folder}/SOURCES.json`,"utf8")) as {commit:string;assets:Record<string,{sha256:string;blob:string}>};
  assert.match(manifest.commit,/^[a-f0-9]{40}$/);
  assert.equal(Object.keys(manifest.assets).length,folder==="ranks"?DISPLAY_RANKS.length:6);
  for(const [file,source] of Object.entries(manifest.assets)){
   const bytes=readFileSync(`public/${folder}/${file}`);
   assert.equal(bytes.subarray(1,4).toString(),"PNG");
   assert.equal(createHash("sha256").update(bytes).digest("hex"),source.sha256);
   assert.equal(createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex"),source.blob);
  }
 }
 for(const rarity of ["Common","Uncommon","Rare","Epic","Legendary","Mythic"]){
  const html=renderToStaticMarkup(createElement(RarityBadge,{rarity}));
  assert.ok(html.includes(`aria-label="${rarity}"`));
  assert.ok(html.includes(`/rarity/${rarity.toLowerCase()}.png`));
 }
 assert.doesNotMatch(renderToStaticMarkup(createElement(RarityBadge,{rarity:"Unknown"})),/<img/);
});

test("failed artwork falls back to readable text and a changed source can load again",async()=>{
 const dom=new JSDOM("<!doctype html><html><body></body></html>",{url:"http://localhost"});
 const previous={window:globalThis.window,document:globalThis.document,self:globalThis.self};
 Object.assign(globalThis,{window:dom.window,document:dom.window.document,self:dom.window});
 const {render,fireEvent,cleanup,act}=await import("@testing-library/react");
 try{
  const view=render(createElement(RankBadge,{rank:13}));
  fireEvent.error(view.container.querySelector("img")!);
  assert.equal(view.container.textContent,"Gold II");
  view.rerender(createElement(RankBadge,{rank:14}));
  assert.ok(view.getByRole("img",{name:"Gold III"}));
  view.unmount();
  const selector=render(createElement("label",null,"Target rank",createElement(RankSelect,{name:"target",defaultValue:"13"})));
  fireEvent.change(selector.getByRole("combobox",{name:"Target rank"}),{target:{value:"16"}});
  assert.equal(selector.container.querySelector(".rankBadge")!.getAttribute("aria-label"),"Diamond II");
  selector.unmount();
  await act(async()=>cleanup());
 }finally{Object.assign(globalThis,previous);dom.window.close();}
});
