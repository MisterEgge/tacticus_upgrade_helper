import rosters from "../../config/campaign_rosters.json";

export type CampaignType = "Standard" | "Mirror" | "Elite" | "EliteMirror";
export type Campaign = {
    id: string;
    name: string;
    type: CampaignType;
    battles?: Array<{ battleIndex: number }>;
};

// API names omit variants; the synced battle catalog includes them in the name.
export function campaignKey(name: string, type: string): string
{

    const mirror = /mirror/i.test(type) || /\bmirror\b/i.test(name);
    const elite = /elite/i.test(type) || /\belite\b/i.test(name);
    const base = name.replace(/(?:\s+(?:Elite|Mirror))+$/i, "").trim();
    const canonicalBase = /^Saim-Hainn$/i.test(base) ? "Saim-Hann" : base;
    return `${canonicalBase}${mirror ? " Mirror" : ""}${elite ? " Elite" : ""}`;

}

export function requiredCampaignName(campaign: {name: string; type: string}): string
{

    return campaignKey(campaign.name, campaign.type).replace(/ Elite$/, "");

}

/** The upstream character catalog also lists time-limited Campaign Events. */
export function regularCampaignRequirements(names: readonly string[]): string[] {
    return [...new Set(names.map(name => requiredCampaignName({name, type: "Standard"})))]
        .filter(name => Object.hasOwn(rosters.campaigns, name));
}

export type CampaignBattleDefinition = { campaign: string; campaignType: string; nodeNumber: number };

export function finalCampaignBattle(campaignName: string, campaignType: string, battles: Iterable<CampaignBattleDefinition>): number | null
{

    const key = campaignKey(campaignName, campaignType);
    const nodes = [...battles].filter(battle => campaignKey(battle.campaign, battle.campaignType) === key).map(battle => battle.nodeNumber);
    if (!nodes.length || nodes.some(node => !Number.isInteger(node) || node <= 0)) return null;
    return Math.max(...nodes);

}

export function campaignIsComplete(campaign: { name: string; type: string; highestCompletedBattle?: number | null } | undefined, battles: Iterable<CampaignBattleDefinition>): boolean
{

    return !!campaign && campaignCompletionStatus(
        campaign.highestCompletedBattle, finalCampaignBattle(campaign.name, campaign.type, battles),
    ) === "complete";

}

export function campaignCompletionStatus(completed: number | null | undefined, final: number | null) {
    if (completed == null || !Number.isInteger(completed) || completed < 0 || final === null) return "unknown";
    return completed >= final ? "complete" : "unfinished";
}

export const CAMPAIGN_THREE_STAR_EVENT = "tacticus:campaign-three-star";
export const campaignThreeStarStorageKey = (campaign: string) => `${CAMPAIGN_THREE_STAR_EVENT}:${campaign}`;

export function campaignThreeStarComplete(highestThreeStarBattle: number | null | undefined, finalBattle: number | null): boolean
{

    return highestThreeStarBattle !== null && highestThreeStarBattle !== undefined
        && Number.isInteger(highestThreeStarBattle) && highestThreeStarBattle > 0
        && finalBattle !== null && Number.isInteger(finalBattle) && finalBattle > 0
        && highestThreeStarBattle === finalBattle;

}

export function campaignProgress(campaign: Campaign)
{

    const indices = campaign.battles?.map(b => b.battleIndex);
    // Missing/malformed data is unknown, not zero progress. The API schema allows
    // a terminal sentinel (index 75); it proves battle 75, not an actual battle 76.
    if (!indices || indices.some(i => !Number.isInteger(i) || i < 0 || i > 75))
    {

        return { highestUnlockedBattle: null, highestCompletedBattle: null, highestConfirmedThreeStarBattle: null };

    }
    const highestUnlockedBattle = indices.reduce((max, i) => Math.max(max, i + 1), 0);
    return {
        highestUnlockedBattle,
        highestCompletedBattle: Math.max(0, highestUnlockedBattle - 1),
        // The checked-in official API schema exposes attempts, not stars/medals.
        highestConfirmedThreeStarBattle: null
    };

}

export type SnapshotUnit = {
    id: string;
    rank?: number;
    progressionIndex?: number;
    abilities?: Array<{ id: string; level: number }>;
};
export type CampaignCharacter = { id: string; name: string; campaignsRequiredIn: string[] };
export type SnapshotPlayer = {
    metaData?: { lastUpdatedOn?: number };
    player: { units: SnapshotUnit[]; progress?: { campaigns?: Campaign[] } };
};

export function buildCampaignSnapshot(player: SnapshotPlayer, characters: CampaignCharacter[], capturedAt: string)
{

    const units = new Map(player.player.units.map(u => [u.id, u]));
    const campaigns = Object.fromEntries((player.player.progress?.campaigns ?? [])
        .filter(c => c.type === "Elite" || c.type === "EliteMirror")
        .map(c => [c.id, {
            id: c.id,
            name: requiredCampaignName(c),
            type: c.type,
            ...campaignProgress(c),
            requiredCharacters: characters.filter(ch => regularCampaignRequirements(ch.campaignsRequiredIn).includes(requiredCampaignName(c))).map(ch =>
            {

                const u = units.get(ch.id);
                return {
                    name: ch.name, id: ch.id,
                    rank: u?.rank ?? null,
                    progressionIndex: u?.progressionIndex ?? null,
                    activeLevel: u?.abilities?.[0]?.level ?? null,
                    passiveLevel: u?.abilities?.[1]?.level ?? null
                };

            })
        }]));
    return {
        schemaVersion: 2 as const,
        capturedAt,
        apiLastUpdatedOn: player.metaData?.lastUpdatedOn ?? null,
        campaigns
    };

}

export type CampaignSnapshot = ReturnType<typeof buildCampaignSnapshot>;

// Compare against ALL observations, so partial/stale responses cannot reset the
// milestone baseline and create duplicate clear events when progress reappears.
export function advancedCampaigns(current: CampaignSnapshot, history: CampaignSnapshot[]): string[]
{

    return Object.entries(current.campaigns).filter(([id, c]) =>
    {

        if (c.highestCompletedBattle === null || c.highestCompletedBattle === 0) return false;
        const prior = history.flatMap(s =>
        {

            const value = s.campaigns[id]?.highestCompletedBattle;
            return typeof value === "number" ? [value] : [];

        });
        // First observation is a baseline, never evidence of a recent advance.
        return prior.length > 0 && c.highestCompletedBattle > Math.max(...prior);

    }).map(([id]) => id);

}

import { DISPLAY_RANKS } from "./ranks";
export const campaignRankNames = DISPLAY_RANKS;

export function campaignRankIndex(rank?: string): number | null
{

    if (!rank) return null;
    const index = campaignRankNames.indexOf(rank as typeof campaignRankNames[number]);
    return index >= 0 ? index : null;

}

export function campaignRankGap(currentRank: number | null | undefined, targetRank?: string): number | null
{

    const target = campaignRankIndex(targetRank);
    if (currentRank === null || currentRank === undefined || target === null || !Number.isInteger(currentRank) || currentRank < 0) return null;
    return Math.max(0, target - currentRank);

}

export function abilityTargetLevel(target?: string): number | null
{

    if (!target) return null;
    const match = target.match(/\d+/);
    return match ? Number(match[0]) : null;

}

export function abilityGap(current: number | null | undefined, target?: string): number | null
{

    const level = abilityTargetLevel(target);
    if (current === null || current === undefined || level === null) return null;
    return Math.max(0, level - current);

}

export type CampaignRecommendationInput = {
    campaign: string;
    campaignComplete?: boolean | undefined;
    characterId: string;
    characterName: string;
    currentRank: number | null;
    targetRank?: string | undefined;
    role?: string | undefined;
    confidence?: string | undefined;
    accountPriority?: number | undefined;
};

export type CampaignRecommendation = CampaignRecommendationInput & {
    targetRankIndex: number | null;
    rankStepsRemaining: number | null;
    recommendationPriority: number;
    reason: string;
};

export function campaignRecommendationPriority(input: CampaignRecommendationInput): CampaignRecommendation
{

    const targetRankIndex = campaignRankIndex(input.targetRank);
    const rankStepsRemaining = campaignRankGap(input.currentRank, input.targetRank);
    if (input.campaignComplete)
        return { ...input, targetRankIndex: input.currentRank, rankStepsRemaining: 0, recommendationPriority: 0, reason: "Campaign already complete; no campaign-driven investment needed" };
    if (targetRankIndex === null || rankStepsRemaining === null)
        return { ...input, targetRankIndex, rankStepsRemaining, recommendationPriority: 0, reason: "Target or live account rank unavailable" };
    if (rankStepsRemaining === 0)
        return { ...input, targetRankIndex, rankStepsRemaining, recommendationPriority: 0, reason: "Campaign rank target already met" };
    const role = (input.role ?? "").toLowerCase();
    const roleWeight = role.includes("primary") || role.includes("carry") ? 30 : role.includes("contributor") || role.includes("support") ? 15 : 5;
    const confidenceWeight = input.confidence === "high" ? 15 : input.confidence === "medium" ? 8 : 0;
    const accountWeight = Math.round((input.accountPriority ?? 0) / 10);
    const gapWeight = Math.min(20, rankStepsRemaining * 4);
    return {
        ...input,
        targetRankIndex,
        rankStepsRemaining,
        recommendationPriority: roleWeight + confidenceWeight + accountWeight + gapWeight,
        reason: input.role ?? "Campaign requirement"
    };

}
