import {rename,writeFile} from "node:fs/promises";
import {parseTerminusWarLineups} from "./domain/warLineupImport";

const urls={
 attack:"https://terminusmaximus.com/guild-wars/attack/",
 defend:"https://terminusmaximus.com/guild-wars/defend/",
} as const;
const importedAt=new Date().toISOString();
const [attackResponse,defendResponse]=await Promise.all([fetch(urls.attack),fetch(urls.defend)]);
if(!attackResponse.ok)throw new Error(`Could not download Terminus Maximus attack lineups: HTTP ${attackResponse.status}.`);
if(!defendResponse.ok)throw new Error(`Could not download Terminus Maximus defense lineups: HTTP ${defendResponse.status}.`);
const [attackHtml,defendHtml]=await Promise.all([attackResponse.text(),defendResponse.text()]);
const observations={
 schemaVersion:1,
 importedAt,
 attack:parseTerminusWarLineups(attackHtml,"attack",importedAt),
 defend:parseTerminusWarLineups(defendHtml,"defend",importedAt),
};
const path="config/war_lineup_observations.json",temporaryPath=`${path}.${process.pid}.tmp`;
await writeFile(temporaryPath,JSON.stringify(observations,null,2)+"\n","utf8");
await rename(temporaryPath,path);
console.log(`Imported ${observations.attack.lineups.length} attack and ${observations.defend.lineups.length} defense lineups (${observations.attack.edition}).`);
