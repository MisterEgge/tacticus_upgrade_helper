import assert from "node:assert/strict";
import test from "node:test";
import characterData from "../data/character_catalog.json";
import pool from "../data/game/equipment-characters.json";
import {cleanoutCatalog,cleanoutStage,inventoryCleanout} from "../src/domain/inventoryCleanout";
import {preferredEquipmentItemId} from "../src/domain/equipmentOptions";
import type {EquipmentCharacter,EquipmentDefinition} from "../src/domain/equipmentCompatibility";
const chars:EquipmentCharacter[]=[{id:"a",name:"A",faction:"Faction",equipment:["I_Test"]},{id:"b",name:"B",faction:"Faction",equipment:["I_Test"]}];
const eq:Record<string,EquipmentDefinition>=Object.fromEntries(["Rare","Epic","Legendary"].map((rarity,index)=>[`I_Test_${["R","E","L"][index]}001`,{type:"I_Test",rarity,name:rarity,allowedFactions:["Faction"],baseStats:{},statsByLevel:Array.from({length:11},()=>({}))}]));
const unit=(id="a",index=12,item="I_Test_E001",level=1)=>({id,name:id.toUpperCase(),progressionIndex:index,items:[{slotId:"Slot1",id:item,level}]});

test("cleanout uses exact faction/unit restrictions rather than every character with the same equipment type",()=>{
 const [row]=inventoryCleanout([{id:"I_Test_R001",level:1,amount:4}],[unit()],[],[chars[0]!,{...chars[1]!,faction:"Other"}],eq);
 assert.equal(row!.status,"SCRAP SAFE");assert.equal(row!.scrap,4);assert.deepEqual(row!.recipients,[]);
 const [empty]=inventoryCleanout([{id:"I_Test_R001",level:1,amount:4}],[{...unit(),items:[]}],[],[chars[0]!,{...chars[1]!,faction:"Other"}],eq);
 assert.deepEqual(empty!.recipients.map(r=>r.id),["a"]);
 const [specific]=inventoryCleanout([{id:"I_Test_R001",level:1,amount:4}],[unit()],[],chars,{...eq,I_Test_R001:{...eq.I_Test_R001!,allowedFactions:[],allowedUnits:["a"]}});
 assert.equal(specific!.scrap,4);
});

test("locked recipients get explicit future reserves; owned-roster scope excludes them without claiming permanence",()=>{
 const items=[{id:"I_Test_R001",level:1,amount:4}];
 const [full]=inventoryCleanout(items,[unit()],[],chars,eq);
 const [owned]=inventoryCleanout(items,[unit()],[],chars,eq,{reserveLocked:false});
 assert.equal(full!.keep,1);assert.equal(full!.scrap,3);assert.equal(full!.futureReserve,1);
 assert.equal(owned!.scrap,4);assert.equal(owned!.futureReserve,0);assert.equal(owned!.futureRecipients,1);
 assert.match(owned!.reason,/excluded by your scope/);
});

test("future ascensions reserve higher-tier gear even before the character can equip it; index 15 remains Legendary",()=>{
 const [row]=inventoryCleanout([{id:"I_Test_L001",level:1,amount:3}],[unit("a",6),unit("b",15)],[],chars,eq);
 assert.equal(row!.keep,2);assert.equal(row!.scrap,1);
 assert.match(row!.recipients[0]!.reason,/Future ascension/);
});

test("missing exact compatibility, level stats and catalog coverage never yield salvage candidates",()=>{
 const items=[{id:"I_Test_R001",level:1,amount:8}];
 const cases=[inventoryCleanout(items,[],[],chars,{}),inventoryCleanout(items,[],[],[],eq),inventoryCleanout(items,[],[],chars,{...eq,I_Test_R001:{...eq.I_Test_R001!,allowedFactions:[]}}),inventoryCleanout([{...items[0]!,level:99}],[unit()],[],chars,eq)];
 for(const rows of cases){assert.equal(rows[0]!.status,"UNKNOWN — DO NOT SCRAP");assert.equal(rows[0]!.keep,8);assert.equal(rows[0]!.scrap,0);}
});

test("different copy levels stay separate; allocated copies and higher-level upgrades are protected",()=>{
 const [row]=inventoryCleanout([{id:"I_Test_R001",level:1,amount:3},{id:"I_Test_R001",level:7,amount:1},{id:"I_Test_R001",level:1,amount:2}],[unit("a",12,"I_Test_R001",1)],[{characterId:"a",slotId:"Slot1",allocatedItemId:"I_Test_R001",allocatedLevel:7},{characterId:"a",slotId:"Slot1",allocatedItemId:"I_Test_R001",allocatedLevel:7}],[chars[0]!],eq);
 assert.equal(row!.amount,6);assert.equal(row!.planned,1);assert.equal(row!.keep,1);assert.equal(row!.scrap,5);
 assert.deepEqual(row!.stacks.map(s=>[s.level,s.amount,s.keep,s.scrap,s.allocated]),[[7,1,1,0,1],[1,5,0,5,0]]);
});

test("already-covered leveled copies are retained for manual review instead of automatically salvaged",()=>{
 const [row]=inventoryCleanout([{id:"I_Test_R001",level:7,amount:2},{id:"I_Test_R001",level:1,amount:3}],[unit()],[],[chars[0]!],eq);
 assert.equal(row!.invested,2);assert.equal(row!.keep,2);assert.equal(row!.scrap,3);assert.match(row!.reason,/leveled surplus/);
});

test("a same-rarity preferred block replacement is reserved; lower-chance blocks remain manual situational choices",async()=>{
 const shops=(await import("../data/game/shops.json")).default;
 const character:EquipmentCharacter={id:"a",name:"A",faction:"ThousandSons",equipment:["I_Block"],traits:[]};
 const u=unit("a",15,"I_Block_L006",3);
 const rows=inventoryCleanout([{id:"I_Block_L003",level:1,amount:2},{id:"I_Block_E006",level:1,amount:2}],[u],[],[character],shops.equipment);
 const shield=rows.find(row=>row.id==="I_Block_L003")!;
 assert.equal(shield.ownedReserve,1);assert.equal(shield.keep,1);assert.equal(shield.scrap,1);assert.match(shield.recipients[0]!.reason,/Preferred block/);
 const sigil=rows.find(row=>row.id==="I_Block_E006")!;
 assert.equal(sigil.status,"SITUATIONAL — REVIEW");assert.equal(sigil.scrap,0);
});

test("one slot keeps one upgrade across tiers, with a planned copy taking precedence",()=>{
 const items=["I_Test_E001","I_Test_L001"].map(id=>({id,level:1,amount:2}));
 const roster=[unit("a",12,"I_Test_R001")];
 const rows=inventoryCleanout(items,roster,[],[chars[0]!],eq);
 assert.deepEqual(rows.map(r=>[r.rarity,r.keep]),[["Epic",0],["Legendary",1]]);
 const planned=inventoryCleanout(items,roster,[{characterId:"a",slotId:"Slot1",allocatedItemId:"I_Test_E001"}],[chars[0]!],eq);
 assert.deepEqual(planned.map(r=>[r.rarity,r.keep]),[["Legendary",0],["Epic",1]]);
});

test("each catalog slot gets at most one baseline across variants in mixed and full rosters",async()=>{
 const catalog=cleanoutCatalog(pool.characters,characterData.characters);
 assert.equal(catalog.length,new Set([...pool.characters,...characterData.characters].map(c=>c.id)).size);
 const equipment=(await import("../data/game/shops.json")).default.equipment;
 for(const rarity of ["Legendary","Epic"] as const){
 const items=Object.entries(equipment).filter(([,item])=>item.rarity===rarity).map(([id])=>({id,level:1,amount:500}));
 for(const owned of [[],catalog.filter((_,i)=>i%2===0),catalog]){
  const units=owned.map(c=>({...unit(c.id),items:[]}));
  const rows=inventoryCleanout(items,units,[],catalog,equipment,{reserveLocked:true,minimum:"Epic"});
  for(const c of catalog){
   const picks=rows.filter(row=>row.recipients.some(r=>r.id===c.id));
   for(const pick of picks){
    const item=equipment[pick.id as keyof typeof equipment];
    assert.equal(pick.recipients.find(r=>r.id===c.id)?.owned,owned.includes(c));
    assert.equal(preferredEquipmentItemId(c,c.traits??[],c.equipment,item.rarity,pick.id,equipment),null,c.name+" "+pick.id);
   }
   for(const type of new Set(c.equipment)){
    const count=picks.filter(row=>row.type===type).flatMap(row=>row.recipients.filter(r=>r.id===c.id)).length;
    assert.equal(count,c.equipment.filter(t=>t===type).length,c.name+" "+type);
   }
  }
  for(const row of rows)assert.equal(row.keep+row.scrap,row.amount);
 }
 }
});

test("Cleanout stages use account level and actual character stars, with Mythic taking priority",()=>{
 const stage=(level:number|undefined,...indexes:number[])=>cleanoutStage(level,indexes.map(progressionIndex=>({progressionIndex})));
 assert.deepEqual(stage(19,10),{label:"Early game",minimum:"Common"});
 assert.deepEqual(stage(20,14),{label:"Mid game",minimum:"Rare"});
 assert.deepEqual(stage(35,14,15),{label:"Late mid game",minimum:"Epic"});
 for(const index of [16,17,18,19])assert.deepEqual(stage(35,15,index),{label:"Late game",minimum:"Epic"});
 assert.equal(stage(undefined,99).minimum,"Common");
 assert.equal(stage(30,99).minimum,"Rare");
});

test("four locked Necron armor slots share only compatible high-tier stock after owned picks",async()=>{
 const equipment=(await import("../data/game/shops.json")).default.equipment;
 const catalog=cleanoutCatalog(pool.characters,characterData.characters);
 const necrons=catalog.filter(c=>c.faction==="Necrons"&&c.equipment.includes("I_Defensive")).slice(0,4);
 assert.equal(necrons.length,4);
 const tau=catalog.find(c=>c.faction==="Tau"&&c.equipment.includes("I_Defensive"))!;
 const roster=[{...unit(tau.id,15),items:[]}];
 const items=["C","U","R","E","L"].map(code=>({id:"I_Defensive_"+code+"005",amount:code==="L"?2:6,level:1}));
 for(const reserveLocked of [true,false]){
  const rows=inventoryCleanout(items,roster,[],[...necrons,tau],equipment,{reserveLocked,minimum:cleanoutStage(40,roster).minimum});
  const legendary=rows.find(row=>row.rarity==="Legendary")!;
  assert.equal(legendary.ownedReserve,1);
  assert.equal(legendary.futureReserve,reserveLocked?1:0);
  assert.equal(rows.find(row=>row.rarity==="Epic")!.keep,reserveLocked?3:0);
  for(const row of rows.filter(row=>["Common","Uncommon","Rare"].includes(row.rarity)))assert.equal(row.scrap,6);
 }
});

test("locked slots accept substitutes down to the account floor and protect leveled and assigned gear",()=>{
 const catalog=[{...chars[0]!,initialRarity:"Legendary"},{...chars[1]!,initialRarity:"Uncommon"}];
 const items=[{id:"I_Test_E001",amount:3,level:1},{id:"I_Test_R001",amount:4,level:1},{id:"I_Test_R001",amount:1,level:2}];
 const rows=inventoryCleanout(items,[],[],catalog,eq,{reserveLocked:true,minimum:"Epic"});
 assert.deepEqual(rows.find(row=>row.rarity==="Epic")!.recipients.map(r=>r.id),["a","b"]);
 assert.equal(rows.find(row=>row.rarity==="Rare")!.futureReserve,0);
 const owned=[{...unit("b",15),items:[]}];
 const planned=inventoryCleanout(items,owned,[{characterId:"b",slotId:"Slot1",allocatedItemId:"I_Test_R001",allocatedLevel:1}],catalog,eq,{reserveLocked:true,minimum:"Epic"});
 assert.equal(planned.find(row=>row.rarity==="Rare")!.keep,2);
 assert.equal(planned.find(row=>row.rarity==="Epic")!.keep,1);
});

test("a locked slot uses a compatible alternate only when the preferred copy is unavailable",async()=>{
 const equipment=(await import("../data/game/shops.json")).default.equipment;
 const catalog=[{id:"fixture",name:"Future Necron",faction:"Necrons",equipment:["I_Defensive"],initialRarity:"Legendary"}];
 for(const amount of [0,1]){
  const rows=inventoryCleanout([{id:"I_Defensive_E003",amount:3,level:1},{id:"I_Defensive_E005",amount,level:1}],[],[],catalog,equipment,{reserveLocked:true,minimum:"Epic"});
  assert.equal(rows.find(row=>row.id==="I_Defensive_E003")!.keep,1-amount);
  assert.equal(rows.reduce((sum,row)=>sum+row.keep,0),1);
 }
});

test("each available Legendary Pulse Pistol releases one Epic substitute for three locked T’au",async()=>{
 const equipment=(await import("../data/game/shops.json")).default.equipment;
 const catalog=cleanoutCatalog(pool.characters,characterData.characters).filter(c=>c.faction==="Tau"&&c.initialRarity==="Legendary").slice(0,3);
 assert.equal(catalog.length,3);
 for(let amount=0;amount<=3;amount++){
  const rows=inventoryCleanout([{id:"I_Crit_L009",amount,level:1},{id:"I_Crit_E009",amount:3,level:1}],[],[],catalog,equipment,{reserveLocked:true,minimum:"Epic"});
  const epic=rows.find(row=>row.rarity==="Epic")!;
  assert.equal(epic.keep,3-amount);
  assert.equal(epic.scrap,amount);
  assert.equal(rows.find(row=>row.rarity==="Legendary")?.keep??0,amount);
  assert.equal(new Set(rows.flatMap(row=>row.recipients.map(r=>r.id))).size,3);
 }
});
