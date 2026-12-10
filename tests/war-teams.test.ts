import test from "node:test";
import assert from "node:assert/strict";
import { uniqueWarTeamIndexes, restoreWarTeamIndexes, warSlotChoices, chooseWarTeamForSlot, swapWarTeamSlots, distinctWarSlots, buildDistinctDefenseTeams, buildDistinctOffenseTeams, type DefenseCore, type OffenseCore } from "../src/domain/warTeams";

test("default War assignments preserve complete slots and prefer Gold-ready teams over higher sample counts",()=>{
    const team=(names:string[],used:number,priority=0)=>({members:names.map(name=>({name})),used,priority});
    const silver=team(["A","B"],800);
    assert.deepEqual(uniqueWarTeamIndexes([silver,team(["A","C"],0,1),team(["D"],10)],2),[1,2]);
    assert.deepEqual(uniqueWarTeamIndexes([silver,team(["A","C"],0,1),team(["C"],10)],2),[0,2]);
});
import {readFileSync} from "node:fs";

test("War defaults choose five distinct teams instead of the five first options", () =>
{
    const teams = [
        { used: 100, members: [{ name: "A" }, { name: "B" }] },
        { used: 90, members: [{ name: "A" }, { name: "C" }] },
        { used: 80, members: [{ name: "D" }, { name: "E" }] },
        { used: 70, members: [{ name: "F" }, { name: "G" }] },
        { used: 60, members: [{ name: "H" }, { name: "I" }] },
        { used: 50, members: [{ name: "J" }, { name: "K" }] }
    ];
    assert.deepEqual(uniqueWarTeamIndexes(teams, 5), [0, 2, 3, 4, 5]);
});

test("equivalent War lineups keep the strongest evidence and retain source order for ties",()=>{
    const team=(names:string[], used:number, priority=0)=>({members:names.map(name=>({name})),used,priority});
    const teams=[team(["A","B"],10),team(["C","D"],20),team(["D","C"],20),team(["B","A"],50),team(["A","B"],8,1),team(["C","E"],20)];
    assert.deepEqual(uniqueWarTeamIndexes(teams,2),[1,4]);
    assert.deepEqual(uniqueWarTeamIndexes(teams,3),[1,4]);
    assert.deepEqual(uniqueWarTeamIndexes(teams.slice(0,4),2),[1,3]);
});

test("saved War teams restore by name and reject missing or duplicate characters",()=>{
    const teams=[
        {name:"A",used:100,members:[{name:"one"}]},
        {name:"B",used:90,members:[{name:"two"}]},
        {name:"C",used:80,members:[{name:"one"}]}
    ];
    assert.deepEqual(restoreWarTeamIndexes(teams,["B","A"],2),[1,0]);
    assert.deepEqual(restoreWarTeamIndexes(teams,["C","A"],2),[0,1]);
    assert.deepEqual(restoreWarTeamIndexes(teams,["missing","B"],2),[0,1]);
    assert.deepEqual(restoreWarTeamIndexes(teams,"broken",2),[0,1]);
});

test("a source lineup repeating a character cannot enter any assigned slot",()=>{
    const teams=[{name:"Invalid",used:100,members:[{name:"Typhus"},{name:"Typhus"}]},{name:"Valid",used:50,members:[{name:"Typhus"}]},{name:"Other",used:40,members:[{name:"Maladus"}]}];
    assert.deepEqual(uniqueWarTeamIndexes(teams,2),[1,2]);
    assert.equal(chooseWarTeamForSlot(teams,[1,2],0,0),null);
    assert.deepEqual(restoreWarTeamIndexes(teams,["Invalid","Other"],2),[1,2]);
});

test("actual sourced defense assignments use each character only once",()=>{
    const source=JSON.parse(readFileSync("config/war_defense_teams.json","utf8")) as {validatedFullLineups:Array<{used:number;members:string[]}>};
    const teams=source.validatedFullLineups.map(team=>({used:team.used,members:team.members.map(name=>({name}))}));
    const selected=uniqueWarTeamIndexes(teams,5).flatMap(index=>teams[index]!.members.map(member=>member.name));
    assert.equal(selected.length,25);
    assert.equal(new Set(selected).size,25);
});

test("owned defense cores yield ten separate five-character teams with no reused core or flex",()=>{
    const source=JSON.parse(readFileSync("config/war_defense_teams.json","utf8")) as {teams:DefenseCore[]};
    // Synthetic all-owned roster tests source capacity independently of account unlocks.
    const report={roster:[...new Set(source.teams.flatMap(team=>[...team.core,...team.flex.map(member=>member.name)]))].map(name=>({name}))};
    const teams=buildDistinctDefenseTeams(source.teams,new Set(report.roster.map(unit=>unit.name)));
    const names=teams.flatMap(team=>team.members);
    assert.equal(teams.length,10);
    assert.equal(names.length,50);
    assert.equal(new Set(names).size,50);
    assert.ok(teams.every(team=>team.evidence==="core-flex"));
    assert.ok(teams.every(team=>source.teams.some(core=>core.core.every(name=>team.members.includes(name)))));
    const candidates=teams.map(team=>({...team,members:team.members.map(name=>({name}))}));
    const slots=candidates.map((_,index)=>index);
    assert.equal(warSlotChoices(candidates,slots,0).assigned.length,10);
    const swapped=chooseWarTeamForSlot(candidates,slots,0,9)!;
    assert.equal(swapped[0],9);
    assert.equal(swapped[9],0);
    assert.equal(distinctWarSlots(candidates,swapped),true);
});

test("owned offense cores can build ten distinct suggested teams with no repeated characters",()=>{
    const source=JSON.parse(readFileSync("config/war_offense_teams.json","utf8")) as {teams:OffenseCore[];validatedFullLineups:Array<{used:number;members:string[]}>};
    const owned=new Set(source.teams.flatMap(team=>[...team.core,...team.flex.map(member=>member.name)]));
    const teams=buildDistinctOffenseTeams(source.teams,owned);
    assert.equal(teams.length,10);
    const names=teams.flatMap(team=>team.members);
    assert.equal(names.length,50);
    assert.equal(new Set(names).size,50);
    assert.ok(teams.every(team=>team.evidence==="core-flex"));
    assert.ok(teams.every(team=>team.core.length===3&&team.flex.length>0));
    assert.ok(teams.every(team=>source.teams.some(core=>core.name===team.name&&core.core.every(name=>team.members.includes(name)))));
    assert.ok(teams.every(team=>team.members.filter(name=>!source.teams.find(core=>core.name===team.name)!.core.includes(name)).length===2));
    const flexNames=teams.flatMap(team=>team.flex.map(candidate=>candidate.name));
    assert.equal(new Set(flexNames).size,flexNames.length,"each flex candidate is assigned to only one core, its highest-rate association");

    const options=[...teams.map(team=>({used:team.used,members:team.members.map(name=>({name}))})),...source.validatedFullLineups.map(team=>({used:team.used,members:team.members.map(name=>({name}))}))];
    const assigned=uniqueWarTeamIndexes(options,10,teams.map((_,index)=>index));
    assert.equal(assigned.length,10);
    assert.equal(distinctWarSlots(options,assigned),true);
});

test("defense skips incomplete cores and flex pools without consuming any members",()=>{
    const cores:DefenseCore[]=[
        {name:"missing",core:["A","B","unowned"],flex:[{name:"D",used:30},{name:"E",used:20}],used:100,wins:90,score:1},
        {name:"short",core:["A","B","C"],flex:[{name:"D",used:30}],used:100,wins:80,score:1},
        {name:"full",core:["A","B","C"],flex:[{name:"D",used:30},{name:"E",used:20}],used:100,wins:70,score:1}
    ];
    assert.deepEqual(buildDistinctDefenseTeams(cores,new Set(["A","B","C","D","E"])).map(team=>team.members),[["A","B","C","D","E"]]);
});

test("swapping a defense team into a Gold slot keeps all five assignments and their unique members",()=>{
    const teams=["A","B","C","D","E"].map((name,index)=>({used:100-index,members:[{name}]}));
    const selected=[0,1,2,3,4];
    assert.deepEqual(chooseWarTeamForSlot(teams,selected,0,3),[3,1,2,0,4]);
    assert.equal(distinctWarSlots(teams,[3,1,2,0,4]),true);
    assert.equal(selected[0],0);
});

test("slot alternatives exclude another assigned team's Typhus and preserve other slots",()=>{
    const teams=[
        {used:100,members:[{name:"Typhus"},{name:"Maladus"}]},
        {used:90,members:[{name:"Bellator"}]},
        {used:80,members:[{name:"Typhus"},{name:"Corrodius"}]},
        {used:70,members:[{name:"Isabella"}]}
    ];
    const slots=[0,1];
    assert.deepEqual(warSlotChoices(teams,slots,1).alternatives,[3]);
    assert.deepEqual(warSlotChoices(teams,slots,0).alternatives,[2,3]);
    assert.equal(chooseWarTeamForSlot(teams,slots,1,2),null);
    assert.deepEqual(chooseWarTeamForSlot(teams,slots,1,3),[0,3]);
    assert.deepEqual(chooseWarTeamForSlot(teams,slots,1,0),[1,0]);
});
test("moving a defense team between slots swaps assignments and validates slot indexes",()=>{
 assert.deepEqual(swapWarTeamSlots([0,1,2,3,4],0,3),[3,1,2,0,4]);
 assert.deepEqual(swapWarTeamSlots([0,1,null,null,null],0,3),[null,1,null,0,null]);
 assert.equal(swapWarTeamSlots([0,1,2,3,4],-1,2),null);
 assert.equal(swapWarTeamSlots([0,1,2,3,4],2,5),null);
 assert.equal(swapWarTeamSlots([0,1,2,2,4],0,3),null);
});
