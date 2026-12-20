import {readFile} from "node:fs/promises";
import rankGoals from "../../config/campaign_rank_goals.json";
import {campaignCompletionStatus,campaignRecommendationPriority,finalCampaignBattle,requiredCampaignName,type CampaignBattleDefinition} from "../../src/domain/campaigns";
import {getCampaignTargets,getCharacterCatalog} from "./catalog";
import type {Report} from "./report";

const communityGoals: Record<string, {
    buildOrder: Array<{name:string; role:string; active:string; passive:string; eliteActive?:string; elitePassive?:string}>;
    ranks: Record<string, string>;
    note: string;
    guide: string;
    reports: string[];
}> = rankGoals.campaigns;

type RewardBattle = CampaignBattleDefinition & {
    rewards?: {potential?: {id:string; effective_rate?:number; chance_numerator?:number}[]};
};

export function campaignShardDrops(battles:RewardBattle[]) {
    const drops = new Map<string,Set<string>>();
    // Base missions set the order. Only append unique drops from later difficulties.
    const difficulty = (battle:RewardBattle) => Number(/ (Elite|Extremis)( Challenge)?$/.test(battle.campaign) || ["Elite","EliteMirror","Extremis"].includes(battle.campaignType));
    const ordered = [...battles].sort((a,b)=>difficulty(a)-difficulty(b)||a.nodeNumber-b.nodeNumber);
    for (const battle of ordered) {
        const campaign = battle.campaign.replace(/ (Standard|Elite|Extremis)( Challenge)?$/, "");
        for (const reward of battle.rewards?.potential ?? []) {
            const id = /^(?:shards|mythicShards)_(.+)$/.exec(reward.id)?.[1];
            if (!id || (reward.effective_rate ?? reward.chance_numerator ?? 0) <= 0) continue;
            const ids = drops.get(campaign) ?? new Set<string>();
            ids.add(id);
            drops.set(campaign,ids);
        }
    }
    // Missing from the battle export. https://www.terminusmaximus.com/campaign-event/blood-angels/
    if (!drops.has("Armageddon")) drops.set("Armageddon",new Set([
        "bloodIntercessor","bloodDeathCompany","bloodSanguinary","bloodTerminator","bloodMephiston"
    ]));
    return drops;
}

export async function getCampaignPlan(report: Report, catalog: Awaited<ReturnType<typeof getCharacterCatalog>>) {
    const [targets, battles, priorities] = await Promise.all([
        getCampaignTargets(),
        readFile("data/game/campaign-battles.json","utf8").then(text => Object.values(JSON.parse(text) as Record<string,RewardBattle>)),
        readFile("config/character_priorities.json","utf8").then(text => JSON.parse(text) as Record<string,{priority:number}>),
    ]);
    const owned = new Map(report.roster.map(unit => [unit.id, unit]));
    const plan = Object.entries(targets.campaigns).map(([name,campaign]) => {
        const regularType = name.endsWith(" Mirror") ? "Mirror" : "Standard";
        const regular = report.campaignProgress?.find(row => row.type === regularType && requiredCampaignName(row) === name);
        const regularFinal = finalCampaignBattle(name, regularType, battles);
        const eliteType = name.endsWith(" Mirror") ? "EliteMirror" : "Elite";
        const progress = report.campaignProgress?.find(row => row.type === eliteType && requiredCampaignName(row) === name);
        const finalBattle = finalCampaignBattle(progress?.name ?? name,eliteType,battles);
        const goals = communityGoals[name];
        const order = goals?.buildOrder ?? [];
        // Guidance orders the verified roster. It never grants a place in it.
        const characters = catalog.characters.filter(character => character.campaignsRequiredIn.includes(name)).map(character => {
            const guide = order.find(row => row.name === character.name);
            return {
                character, unit:owned.get(character.id), target:campaign.characters[character.name],
                guide, position:guide ? order.indexOf(guide) : Infinity,
            };
        }).sort((a,b) => a.position - b.position);
        function remaining(elite: boolean) {
            const completed = (elite ? progress : regular)?.highestCompletedBattle;
            if (campaignCompletionStatus(completed, elite ? finalBattle : regularFinal) !== "unfinished") return [];
            return characters.map(({character,unit,target,guide}) => campaignRecommendationPriority({
                campaign:name, characterId:character.id, characterName:character.name, currentRank:unit?.rank ?? null,
                targetRank:elite ? target?.rank : goals?.ranks[character.name],
                role:guide?.role ?? target?.role, confidence:elite ? target?.confidence : undefined,
                accountPriority:priorities[character.name]?.priority ?? 0,
            })).filter(row => row.recommendationPriority > 0);
        }
        return {name, regular, regularFinal, goals, progress, finalBattle, characters,
            basePriorities:remaining(false), elitePriorities:remaining(true)};
    });
    return {plan,shards:campaignShardDrops(battles)};
}
