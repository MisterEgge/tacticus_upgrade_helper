import {readFile} from "node:fs/promises";
import rankGoals from "../../config/campaign_rank_goals.json";
import {campaignCompletionStatus,campaignRecommendationPriority,finalCampaignBattle,requiredCampaignName,type CampaignBattleDefinition} from "../../src/domain/campaigns";
import {getCampaignTargets,getCharacterCatalog} from "./catalog";
import type {Report} from "./report";

const communityGoals: Record<string, {
    ranks: Record<string, string>;
    note: string;
    guide: string;
    reports: string[];
}> = rankGoals.campaigns;

export async function getCampaignPlan(report: Report, catalog: Awaited<ReturnType<typeof getCharacterCatalog>>) {
    const [targets, battles, priorities] = await Promise.all([
        getCampaignTargets(),
        readFile("data/game/campaign-battles.json","utf8").then(text => Object.values(JSON.parse(text) as Record<string,CampaignBattleDefinition>)),
        readFile("config/character_priorities.json","utf8").then(text => JSON.parse(text) as Record<string,{priority:number}>),
    ]);
    const owned = new Map(report.roster.map(unit => [unit.id, unit]));
    return Object.entries(targets.campaigns).map(([name,campaign]) => {
        const regularType = name.endsWith(" Mirror") ? "Mirror" : "Standard";
        const regular = report.campaignProgress?.find(row => row.type === regularType && requiredCampaignName(row) === name);
        const regularFinal = finalCampaignBattle(name, regularType, battles);
        const eliteType = name.endsWith(" Mirror") ? "EliteMirror" : "Elite";
        const progress = report.campaignProgress?.find(row => row.type === eliteType && requiredCampaignName(row) === name);
        const finalBattle = finalCampaignBattle(progress?.name ?? name,eliteType,battles);
        const status = campaignCompletionStatus(progress?.highestCompletedBattle, finalBattle);
        const characters = catalog.characters.filter(character => character.campaignsRequiredIn.includes(name)).map(character => ({
            character, unit:owned.get(character.id), target:campaign.characters[character.name],
        }));
        const recommendations = status === "unfinished" ? characters.map(({character,unit,target}) =>
            campaignRecommendationPriority({
                campaign:name, characterId:character.id, characterName:character.name, currentRank:unit?.rank ?? null,
                targetRank:target?.rank, role:target?.role, confidence:target?.confidence, accountPriority:priorities[character.name]?.priority ?? 0,
            })).filter(row => row.recommendationPriority > 0).sort((a,b) => b.recommendationPriority-a.recommendationPriority) : [];
        return {name, regular, regularFinal, goals: communityGoals[name], progress, finalBattle, characters, recommendations};
    });
}
