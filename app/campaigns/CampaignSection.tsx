"use client";

import { useEffect, useState, type ReactNode } from "react";
import { CAMPAIGN_THREE_STAR_EVENT, campaignThreeStarComplete, campaignThreeStarStorageKey } from "../../src/domain/campaigns";

import ThreeStarProgress from "./ThreeStarProgress";

type Props = {
    mode: "Regular" | "Elite";
    confirmed: number | null;
    priorities?: ReactNode;
    name: string;
    progressLabel: ReactNode;
    finalBattle: number | null;
    children: ReactNode;
};

export default function CampaignSection({ mode, confirmed, priorities, name, progressLabel, finalBattle, children }: Props)
{

    const confirmedComplete = campaignThreeStarComplete(confirmed, finalBattle);
    const [open, setOpen] = useState(!confirmedComplete);
    const [threeStar, setThreeStar] = useState<number | null>(null);
    // Keep the original Elite key shared with gear and reallocation.
    const campaign = mode === "Elite" ? name : `${name} Regular`;
    const storageKey = campaignThreeStarStorageKey(campaign);

    useEffect(() =>
    {

        const stored = window.localStorage.getItem(storageKey);
        const parsed = stored ? Number(stored) : NaN;
        setThreeStar(Number.isInteger(parsed) && parsed > 0 && finalBattle && parsed <= finalBattle ? parsed : null);
        setOpen(!confirmedComplete && !campaignThreeStarComplete(parsed, finalBattle));

        function onProgress(event: Event)
        {

            const detail = (event as CustomEvent<{ campaign: string; value: number | null }>).detail;
            if (detail?.campaign === campaign) setThreeStar(detail.value);

        }

        window.addEventListener(CAMPAIGN_THREE_STAR_EVENT, onProgress);
        return () => window.removeEventListener(CAMPAIGN_THREE_STAR_EVENT, onProgress);

    }, [campaign, storageKey, finalBattle, confirmedComplete]);

    const threeStarComplete = confirmedComplete || campaignThreeStarComplete(threeStar, finalBattle);
    const displayed = threeStarComplete ? finalBattle : threeStar;
    const objective = threeStarComplete ? null : threeStar !== null ? `3★ through ${threeStar} · Next: ${threeStar + 1}` : null;
    const percent = displayed !== null && finalBattle ? Math.min(100, Math.round((displayed / finalBattle) * 100)) : 0;

    return <section className="panel detailPanel campaignSection">
        <button type="button" className="campaignSectionToggle" onClick={() => setOpen(value => !value)} aria-expanded={open}>
            <div><p className="eyebrow">Campaign</p><h2>{mode === "Elite" ? `${name} Elite` : name}</h2>
                {threeStarComplete && <strong className="campaignComplete">✓ 100% complete</strong>}{objective ? <small className="campaignObjective">{objective}</small> : null}</div>
            <div className="campaignSectionStatus">
                {displayed !== null && finalBattle !== null ? <div className="campaignStarSummary"><strong>{displayed}/{finalBattle} 3★</strong><span><i style={{ width: `${percent}%` }}/></span></div> : null}
                {!threeStarComplete && <div className="power">{progressLabel}</div>}
                <span className="campaignChevron" aria-hidden="true">{open ? "▴" : "▾"}</span>
            </div>
        </button>
        {open ? <div className="campaignSectionBody">
            {!confirmedComplete && <ThreeStarProgress campaign={campaign} finalBattle={finalBattle}/>}
            {!threeStarComplete && priorities}
            {children}</div> : null}
    </section>;

}
