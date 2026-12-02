import assert from "node:assert/strict";
import test from "node:test";
import {parseTerminusWarLineups} from "../src/domain/warLineupImport";

const heroes=["heroA","heroB","heroC","heroD","heroE"];
const lineupRow=(ids=heroes,machine="mow:forgefiend")=>`<tr><th><div class="lineup">${ids.map((id,index)=>`<a data-unit-id="${id}"><span class="unit-name">Hero ${index+1}</span></a>`).join("")}<span data-unit-id="${machine}"><span class="unit-name">${machine==="missing_unknown"?"":"Forgefiend"}</span></span></div></th><td>Observed</td><td>42 / 50</td></tr>`;
const page=(header:string,row:string)=>`<html><body><p>Infographic updated on Nov 22, 2026</p><table><thead><tr><th>Complete Team</th><th>${header}</th><th>Wins / Attempts</th></tr></thead><tbody>${row}</tbody></table></body></html>`;

test("imports published attack clears and preserves unrecorded Machine of War evidence",()=>{
 const imported=parseTerminusWarLineups(page("Win Rate ↓",lineupRow(heroes,"missing_unknown")),"attack","2026-12-02T00:00:00Z");
 assert.equal(imported.metric,"clear-rate");
 assert.equal(imported.edition,"Nov 22, 2026");
 assert.equal(imported.lineups.length,1);
 assert.deepEqual(imported.lineups[0]?.members,heroes);
 assert.deepEqual(imported.lineups[0]?.memberNames,["Hero 1","Hero 2","Hero 3","Hero 4","Hero 5"]);
 assert.equal(imported.lineups[0]?.machineName,"MoW not recorded");
 assert.equal(imported.lineups[0]?.attempts,50);
 assert.equal(imported.lineups[0]?.wins,42);
 assert.equal(imported.lineups[0]?.rate,84);
 assert.equal(imported.importedAt,"2026-12-02T00:00:00Z");
 assert.match(imported.sourceSha256,/^[a-f0-9]{64}$/);
});

test("imports defense holds as a distinct metric and keeps the recorded machine",()=>{
 const imported=parseTerminusWarLineups(page("Hold Rate ↓",lineupRow()),"defend");
 assert.equal(imported.metric,"hold-rate");
 assert.equal(imported.lineups[0]?.machineName,"Forgefiend");
 assert.equal(imported.lineups[0]?.wins,42);
});

test("rejects challenge pages and malformed observed lineup rows",()=>{
 assert.throws(()=>parseTerminusWarLineups("<html><body>Verify you are human</body></html>","attack"),/No observed attack lineup tables/);
 assert.throws(()=>parseTerminusWarLineups(page("Win Rate ↓",lineupRow(["heroA","heroA","heroC","heroD","heroE"])),"attack"),/five unique heroes/);
 assert.throws(()=>parseTerminusWarLineups(page("Win Rate ↓",lineupRow().replace("42 / 50","51 / 50")),"attack"),/Invalid observed attack lineup result/);
});
