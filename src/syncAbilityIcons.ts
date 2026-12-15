import {mkdir, writeFile} from "node:fs/promises";

const repo = "svehera/tacticusplanner";
async function download(url: string) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    return response;
}

const tree = await (await download(`https://api.github.com/repos/${repo}/git/trees/develop?recursive=1`)).json() as {
    sha: string; tree: {path:string}[];
};
const base = `https://raw.githubusercontent.com/${repo}/${tree.sha}/src/`;
const characters = await (await download(base + "fsd/4-entities/character/data/new-character-data.json")).json() as {
    id: string; Name: string; "Active Ability Names": string[]; "Passive Ability Names": string[];
}[];
const folder = "assets/images/snowprint_assets/abilities/";
const paths = new Map<string,string>();
for (const {path} of tree.tree) {
    if (!path.startsWith("src/" + folder)) continue;
    const match = /\/(ui_icon_ability2?_(\w+)\.png)$/.exec(path);
    if (match) paths.set(match[2]!.toLowerCase(), match[1]!);
}
const pairs = Object.fromEntries(characters.map(c => [c.id, {
    name: c.Name, active: c["Active Ability Names"][0]!, passive: c["Passive Ability Names"][0]!
}]));
const {mows} = await (await download(base + "fsd/4-entities/mow/data/new-mow-data.json")).json() as {
    mows: {snowprintId: string; name: string; primaryAbility: {name:string}; secondaryAbility: {name:string}}[];
};
for (const machine of mows) {
    pairs[machine.snowprintId] = {
        name: machine.name, active: machine.primaryAbility.name, passive: machine.secondaryAbility.name
    };
}
const ids = [...new Set(Object.values(pairs).flatMap(c => [c.active, c.passive]))];
const dir = "public/abilities";
await mkdir(dir, {recursive:true});
for (let start=0; start<ids.length; start+=8) {
    await Promise.all(ids.slice(start,start+8).map(async id => {
        const file = paths.get(id.toLowerCase());
        if (!file || !/^\w+$/.test(id)) throw new Error("Missing ability artwork for " + id);
        const data = Buffer.from(await (await download(base + folder + file)).arrayBuffer());
        if (data.toString("ascii",1,4) !== "PNG") throw new Error("Invalid PNG for " + id);
        await writeFile(`${dir}/${id}.png`, data);
    }));
}
await writeFile(dir + "/manifest.json", JSON.stringify({source:base+folder,characters:pairs},null,2)+"\n");
console.log(`Saved ${ids.length} ability icons for ${Object.keys(pairs).length} units.`);
