export const RANK_NAMES = ["Stone I", "Stone II", "Stone III", "Iron I", "Iron II", "Iron III", "Bronze I", "Bronze II", "Bronze III", "Silver I", "Silver II", "Silver III", "Gold I", "Gold II", "Gold III", "Diamond I", "Diamond II", "Diamond III", "Adamantine I", "Adamantine II"] as const;

// Campaign caps and displayed player ranks extend beyond the synced rank recipes.
export const DISPLAY_RANKS = [...RANK_NAMES, "Adamantine III"] as const;

export function rankName(rank: number): string
{
    return DISPLAY_RANKS[rank] ?? `Unknown rank (${rank})`;
}
