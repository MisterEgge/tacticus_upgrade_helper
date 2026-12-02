import {warDefenseEvidence} from "../lib/warDefensePlan";
import {getWarLineups,type FullLineup} from "../lib/warLineups";
import {suggestGoldDefenseBuilds} from "../../src/domain/warDefenseEvidence";
import {RAID_MACHINES} from "../../src/domain/raidMachine";
import { readFile } from "node:fs/promises";
import Nav from "../components/Nav";
import WarDefensePlanner from "./WarDefensePlanner";
import { getCharacterCatalog } from "../lib/catalog";
import { getReport } from "../lib/report";
import { getUtilityRatings } from "../lib/utilityRatings";
import { validateGuildWarCounterKnowledge, type GuildWarCounterKnowledge } from "../../src/domain/guildWarCounters";
import GuildWarCounterGuide from "./counters/GuildWarCounterGuide";
import { getShopCatalog } from "../lib/shops";
import { shopOffersForItem } from "../../src/domain/shops";
import {warTierMinimumRank} from "../../src/domain/warReadiness";
import type {OffenseCore} from "../../src/domain/warTeams";
import {uniqueWarTeamIndexes} from "../../src/domain/warTeams";
import type {WarUpgradeSource} from "../../src/domain/warUpgrades";
import WarUpgradePlanner from "../upgrades/WarUpgradePlanner";

type BattleRewards={rewards?:{potential?:Array<{id:string;effective_rate?:number;chance_numerator?:number}>}};
type UnlockTarget={id:string;name:string;icon?:string;evidence:"observed core"|"observed flex"|"exact five-character lineup";used:number;win:number;campaigns:string[];shops:Array<{shop:string;rotation:string;price:string}>};
type OffenseEvidence={_meta:{reviewedOn:string};teams:OffenseCore[];validatedFullLineups:Array<{name:string;members:string[];used:number;wins:number}>};

export default async function WarDefense({searchParams}:{searchParams:Promise<{view?:string;team?:string;side?:string;tier?:string}>})
{

    const [params,report,catalog,knowledgeText,shopCatalog,battleText,offenseText]=await Promise.all([searchParams,getReport(),getCharacterCatalog(),readFile("config/guild_war_counters.json","utf8"),getShopCatalog(),readFile("data/game/campaign-battles.json","utf8"),readFile("config/war_offense_teams.json","utf8")]);
    if(!report)return <main><Nav/><div className="empty">Run <code>npm run refresh</code> to load your roster.</div></main>;
    const units=new Map(report.roster.map(unit=>[unit.name,unit]));
    const icons=new Map(catalog.characters.map(character=>[character.id,character.icon]));
    const metadata=new Map(catalog.characters.map(character=>[character.id,character]));
    const memberFor=(name:string)=>{const unit=units.get(name)??report.roster.find(value=>value.id===name);return unit?{id:unit.id,name:unit.name,traits:metadata.get(unit.id)?.traits??[],faction:metadata.get(unit.id)?.faction??"",icon:icons.get(unit.id),rank:unit.rank,rarity:unit.rarity,progressionIndex:unit.progressionIndex,activeLevel:unit.abilities[0]?.level??null,passiveLevel:unit.abilities[1]?.level??null,items:unit.items}:undefined;};
    const build=(lineup:FullLineup)=>{const missing=lineup.members.filter(name=>!units.has(name));return {name:lineup.name,used:lineup.used,wins:lineup.wins,defense:lineup.defense,score:lineup.score,priority:lineup.priority??0,evidence:lineup.evidence,metric:lineup.metric,machineId:lineup.machineId,machineName:lineup.machineName,sourceUrl:lineup.sourceUrl,reasons:lineup.reasons,rosterBuilt:!!lineup.reasons,core:lineup.core??[],flex:(lineup.flex??[]).flatMap(candidate=>{const name=candidate.name??candidate.id;if(!name)return [];const member=memberFor(name);return member?[{name,used:candidate.used,win:candidate.win??((candidate.wins??0)/candidate.used*100),member}]:[];}).sort((a,b)=>b.win-a.win||b.used-a.used||a.name.localeCompare(b.name)),fieldable:missing.length===0,missing,members:lineup.members.map(name=>memberFor(name)??{id:`missing-${name}`,name,traits:[],faction:"",icon:undefined,rank:null,rarity:undefined,progressionIndex:undefined,activeLevel:null,passiveLevel:null,items:[]})};};
    const lineups=await getWarLineups(report,catalog);
    const {offensePlan}=lineups;
    const defense=lineups.defenseOptions.map(lineup=>({...build(lineup),...(lineup.tier?{tier:lineup.tier}:{}),...(lineup.slot!==undefined?{slot:lineup.slot}:{})}));
    const offense=lineups.offense.map(build);
    const selectedOffense=uniqueWarTeamIndexes(lineups.offense.map(team=>({...team,members:team.members.map(name=>({name}))})),10);
    const goldBuildSuggestions=suggestGoldDefenseBuilds(warDefenseEvidence.cores,report.roster,new Set(defense.filter(team=>team.slot!==undefined).flatMap(team=>team.members.map(member=>member.id))),2);
    const goldBuildTargets={
        teams:goldBuildSuggestions.teams.map(team=>({...team,members:team.members.flatMap(id=>memberFor(id)??[])})),
        characters:goldBuildSuggestions.characters.flatMap(target=>{const member=memberFor(target.id);return member?[{...target,member}]:[]})
    };
    const machines=RAID_MACHINES.flatMap(machine=>{const unit=report.roster.find(unit=>unit.id===machine.id);return unit?[{...machine,icon:icons.get(unit.id),rank:unit.rank,rarity:unit.rarity,progressionIndex:unit.progressionIndex,active:unit.abilities[0]?.level??0,passive:unit.abilities[1]?.level??0,activeLevel:unit.abilities[0]?.level??null,passiveLevel:unit.abilities[1]?.level??null,items:unit.items}]:[];});
    const machineIds=new Set(machines.map(machine=>machine.id as string));
    const goldRoster=report.roster.filter(unit=>unit.rank>=warTierMinimumRank("gold")&&!machineIds.has(unit.id))
        .sort((a,b)=>b.rank-a.rank||a.name.localeCompare(b.name)).flatMap(unit=>memberFor(unit.id)??[]);
    const offenseEvidence=JSON.parse(offenseText) as OffenseEvidence;
    const warUpgradeRoster=report.roster.filter(unit=>metadata.has(unit.id)).map(({id,name,rank,rarity})=>({id,name,rank,rarity}));
    const aliases=new Map<string,string>();
    for(const unit of warUpgradeRoster){
        const character=metadata.get(unit.id)!;
        for(const value of [unit.id,unit.name,character.name,character.fullName,character.shortName])aliases.set(value,unit.id);
    }
    const resolve=(name:string)=>aliases.get(name)??`unowned:${name}`;
    const rate=(wins:number,used:number)=>used>0?wins/used*100:NaN;
    const warUpgradeSources:WarUpgradeSource[]=[
        ...warDefenseEvidence.cores.map(core=>({key:`defense:${core.key}`,side:"defense" as const,kind:"core" as const,core:core.core,used:core.used,rate:rate(core.wins,core.used),flex:core.flex.map(choice=>({id:choice.id,used:choice.used,rate:rate(choice.wins,choice.used)}))})),
        ...offenseEvidence.teams.map(core=>({key:`offense:${core.name}`,side:"offense" as const,kind:"core" as const,core:core.core.map(resolve),used:core.used,rate:rate(core.wins,core.used),flex:core.flex.map(choice=>({id:resolve(choice.name),used:choice.used,rate:choice.win}))})),
        ...lineups.offense.filter(lineup=>lineup.evidence==="observed-lineup").map(lineup=>({key:`exact:${lineup.name}:${lineup.machineId??"unknown"}`,side:"offense" as const,kind:"lineup" as const,core:lineup.members.map(resolve),used:lineup.used,rate:rate(lineup.wins,lineup.used),flex:[]} ))
    ];
    const warUpgradeDefaults={defense:lineups.defense.filter(team=>team.slot!==undefined).map(team=>team.members.map(resolve)),offense:selectedOffense.map(index=>lineups.offense[index]!.members.map(resolve)).filter(ids=>ids.length===5)};
    const warUpgrades=<WarUpgradePlanner initialTeam={params.team} initialSide={params.side==="offense"?"offense":"defense"} initialTier={params.tier==="gold"?"gold":"silver"} defenseMetric={warDefenseEvidence.metric} roster={warUpgradeRoster} sources={warUpgradeSources} defaults={warUpgradeDefaults} reviewed={{defense:lineups.observations.defend.edition,offense:lineups.observations.attack.edition}}/>;
    const knowledge=JSON.parse(knowledgeText) as GuildWarCounterKnowledge;
    validateGuildWarCounterKnowledge(catalog.characters,knowledge);
    const ratings=await getUtilityRatings(report);
    const communityScores=new Map(ratings.map(row=>[row.name,row.communityScore]));
    const assigned=new Set([
        ...defense.filter(team=>team.slot!==undefined).flatMap(team=>team.members.map(member=>member.id)),
        ...selectedOffense.flatMap(index=>lineups.offense[index]!.members.map(name=>units.get(name)?.id??name))
    ]);
    const recommended=report.roster.filter(unit=>!assigned.has(unit.id)&&unit.rank>=9&&(communityScores.get(unit.name)??0)>=3).sort((a,b)=>(communityScores.get(b.name)??0)-(communityScores.get(a.name)??0)||b.rank-a.rank).map(unit=>({id:unit.id,name:unit.name,icon:icons.get(unit.id),rank:unit.rank,rarity:unit.rarity,progressionIndex:unit.progressionIndex,activeLevel:unit.abilities[0]?.level??null,passiveLevel:unit.abilities[1]?.level??null,items:unit.items,score:communityScores.get(unit.name)!}));
    const ownedNames=new Set(report.roster.map(unit=>unit.name));
    const unlockEvidence:Array<Omit<UnlockTarget,"id"|"campaigns"|"shops">>=[];
    for(const team of offensePlan.teams??[]){
        for(const name of team.core)unlockEvidence.push({name,evidence:"observed core",used:team.used,win:team.wins/team.used*100});
        for(const candidate of team.flex)unlockEvidence.push({name:candidate.name,evidence:"observed flex",used:candidate.used,win:candidate.win});
    }
    for(const lineup of offensePlan.validatedFullLineups??[])for(const name of lineup.members)unlockEvidence.push({name,evidence:"exact five-character lineup",used:lineup.used,win:lineup.win??lineup.wins/lineup.used*100});
    for(const lineup of lineups.observations.attack.lineups)for(const id of lineup.members){
        const character=metadata.get(id);
        if(character)unlockEvidence.push({name:character.name,evidence:"exact five-character lineup",used:lineup.attempts,win:lineup.rate});
    }
    const bestUnlockEvidence=new Map<string,Omit<UnlockTarget,"id"|"campaigns"|"shops">>();
    for(const evidence of unlockEvidence){
        if(ownedNames.has(evidence.name))continue;
        const current=bestUnlockEvidence.get(evidence.name);
        if(!current||evidence.win>current.win||evidence.win===current.win&&evidence.used>current.used)bestUnlockEvidence.set(evidence.name,evidence);
    }
    const battles=JSON.parse(battleText) as Record<string,BattleRewards&{campaign?:string}>;
    const campaignSources=new Map<string,Set<string>>();
    for(const battle of Object.values(battles))for(const reward of battle.rewards?.potential??[]){
        if(!reward.id.startsWith("shards_")||(reward.effective_rate??reward.chance_numerator??0)<=0)continue;
        const id=reward.id.slice("shards_".length),sources=campaignSources.get(id)??new Set<string>();
        if(battle.campaign)sources.add(battle.campaign);
        campaignSources.set(id,sources);
    }
    const unlockTargets:UnlockTarget[]=[...bestUnlockEvidence].flatMap(([name,evidence])=>{
        const character=catalog.characters.find(value=>value.name===name);
        if(!character)return [];
        const shops=shopCatalog?shopOffersForItem(`shards_${character.id}`,shopCatalog).map(offer=>({shop:offer.shop,rotation:offer.rotation,price:offer.price})):[];
        return [{id:character.id,icon:character.icon,...evidence,campaigns:[...(campaignSources.get(character.id)??[])].sort(),shops}];
    }).sort((a,b)=>b.win-a.win||b.used-a.used||a.name.localeCompare(b.name));
    return <main><Nav/><header><div><p className="eyebrow">GUILD WAR</p><h1>Guild War lineups</h1><p className="sub">Plan your defense, offense, counters, and roster upgrades.</p></div></header><WarDefensePlanner teams={defense} offenseTeams={offense} goldRoster={goldRoster} ownedCharacterIds={report.roster.map(unit=>unit.id)} machines={machines} recommendedUnits={recommended} unlockTargets={unlockTargets} goldBuildTargets={goldBuildTargets} initialMode={params.view==="upgrades"?"upgrades":"defense"} upgrades={warUpgrades} defenseSource={{scope:warDefenseEvidence.scope,metric:warDefenseEvidence.metric,importedAt:warDefenseEvidence.importedAt,lineups:{attack:lineups.observations.attack.edition,defend:lineups.observations.defend.edition,importedAt:lineups.observations.importedAt}}} counterGuide={<GuildWarCounterGuide characters={catalog.characters} knowledge={knowledge}/>}/></main>;

}
