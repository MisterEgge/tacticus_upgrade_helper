import {createHash} from "node:crypto";
import {JSDOM} from "jsdom";

export type WarLineupSide="attack"|"defend";
export type ImportedWarLineup={
 name:string;
 members:string[];
 memberNames:string[];
 machineId:string;
 machineName:string;
 attempts:number;
 wins:number;
 rate:number;
};
export type ImportedWarLineups={
 schemaVersion:1;
 side:WarLineupSide;
 sourceUrl:string;
 importedAt:string;
 sourceSha256:string;
 edition:string;
 metric:"clear-rate"|"hold-rate";
 lineups:ImportedWarLineup[];
};

const sourceUrl=(side:WarLineupSide)=>`https://terminusmaximus.com/guild-wars/${side}/`;

/** Parse the public, server-rendered observed-lineup tables without running page scripts. */
export function parseTerminusWarLineups(html:string,side:WarLineupSide,importedAt=new Date().toISOString()):ImportedWarLineups{
 const dom=new JSDOM(html),document=dom.window.document;
 try{
  const metricHeader=side==="attack"?"Win Rate":"Hold Rate";
  const tables=[...document.querySelectorAll("table")].filter(table=>{
   const headers=[...(table.querySelector<HTMLTableRowElement>("tr")?.cells??[])].map(cell=>cell.textContent?.trim()??"");
   return headers[0]==="Complete Team"&&headers[1]?.startsWith(metricHeader);
  });
  if(!tables.length)throw new Error(`No observed ${side} lineup tables found; expected the published ${metricHeader} tables.`);

  const lineups:ImportedWarLineup[]=[];
  for(const table of tables){
   for(const row of table.querySelectorAll<HTMLTableRowElement>("tbody tr")){
    const cells=[...row.cells],lineupCell=cells[0];
    const units=[...(lineupCell?.querySelectorAll<HTMLElement>("[data-unit-id]")??[])];
    const members=units.map(unit=>unit.dataset.unitId??"").filter(id=>id&&!id.startsWith("mow:")&&id!=="missing_unknown");
    const machine=units.find(unit=>unit.dataset.unitId?.startsWith("mow:")||unit.dataset.unitId==="missing_unknown");
    const matchup=cells[2]?.textContent?.trim().match(/^([\d,]+)\s*\/\s*([\d,]+)/);
    if(members.length!==5||new Set(members).size!==5||!machine||!matchup)throw new Error(`Invalid observed ${side} lineup row: expected five unique heroes, a recorded Machine of War, and wins / attempts.`);
    const wins=Number(matchup[1]!.replace(/,/g,"")),attempts=Number(matchup[2]!.replace(/,/g,""));
    if(!Number.isSafeInteger(attempts)||attempts<=0||!Number.isSafeInteger(wins)||wins<0||wins>attempts)throw new Error(`Invalid observed ${side} lineup result: ${matchup[0]}.`);
    const machineId=machine.dataset.unitId!;
    const machineName=machine.querySelector(".unit-name")?.textContent?.trim()||"MoW not recorded";
    lineups.push({
     name:members.map(id=>units.find(unit=>unit.dataset.unitId===id)?.querySelector(".unit-name")?.textContent?.trim()??id).join(" / "),
     members,memberNames:members.map(id=>units.find(unit=>unit.dataset.unitId===id)?.querySelector(".unit-name")?.textContent?.trim()??id),
     machineId,machineName,attempts,wins,rate:wins/attempts*100,
    });
   }
  }
  if(!lineups.length)throw new Error(`No observed ${side} lineup results found.`);
  const edition=document.body.textContent?.match(/Infographic updated on\s+([A-Za-z]+\s+\d{1,2},\s+\d{4})/)?.[1]?.trim();
  if(!edition)throw new Error(`No infographic update date found on the observed ${side} lineup page.`);
  return {
   schemaVersion:1,side,sourceUrl:sourceUrl(side),importedAt,
   sourceSha256:createHash("sha256").update(html).digest("hex"),
   edition,metric:side==="attack"?"clear-rate":"hold-rate",lineups,
  };
 }finally{dom.window.close();}
}
