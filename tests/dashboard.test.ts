import assert from "node:assert/strict";
import test from "node:test";
import { dashboardFocus,focusedUpgrades } from "../src/domain/dashboard";

test("dashboard combines multiple equipment needs into one character focus", () =>
{

    const rows = dashboardFocus(
        [{ character: "Kharn" }, { character: "Kharn" }, { character: "Bellator" }],
        [{ character: "Kharn", activeLevel: 12, passiveLevel: 17, activeTo17: true, passiveTo17: false }]
    );
    assert.deepEqual(rows, [
        { character: "Kharn", equipmentSlots: 2, abilitySteps: [{ name: "Active", level: 12 }] },
        { character: "Bellator", equipmentSlots: 1, abilitySteps: [] }
    ]);

});

test("dashboard keeps mode actions separate and ranks pinned members before ready upgrades",()=>{
 const step=(label:string,ready=true)=>({label,kind:"ability",ready,href:"/",detail:""});
 const rows=["Bench","Pinned","Core","Flex"].map(name=>({
  name,id:name,checkpoint:false,raid:name==="Bench"?[]:[step("Raid",name!=="Pinned")],
  silver:[step("26")],gold:[step("35")]
 }));
 const war=new Map<string,"silver"|"gold">([["Core","gold"],["Bench","silver"]]);
 const prefs={version:1 as const,modes:[],characters:["Pinned"]};
 const raid=focusedUpgrades(rows,"raid",prefs,["Core"],war);
 assert.deepEqual(raid.map(row=>row.name),["Pinned","Core","Flex"]);
 assert.ok(raid.every(row=>row.action.label==="Raid"));
 assert.deepEqual(focusedUpgrades(rows,"war",prefs,[],war).map(row=>row.action.label),["26","35"]);
 assert.deepEqual(focusedUpgrades(rows,"war",prefs,[],new Map()),[]);
});
