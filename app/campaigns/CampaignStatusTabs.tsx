"use client";

import { useEffect, useState, type ReactNode } from "react";
import { CAMPAIGN_THREE_STAR_EVENT, campaignThreeStarComplete, campaignThreeStarStorageKey } from "../../src/domain/campaigns";
import ViewTabs from "../components/ViewTabs";

type EventTrack = {event: string; name: string; finalBattle: number; content: ReactNode};
const eventKey = (name: string) => `tacticus:campaign-event:${name}`;

function EventSection({track, value, update}: {
    track: EventTrack;
    value: number;
    update: (value: number) => void;
}) {
    const [open, setOpen] = useState(true);
    return <section className="panel detailPanel campaignSection">
        <button type="button" className="campaignSectionToggle" aria-expanded={open} onClick={() => setOpen(!open)}>
            <div><p className="eyebrow">Campaign Event</p><h2>{track.name}</h2></div>
            <div className="campaignSectionStatus">
                <div className="power">{value ? `${value}/${track.finalBattle} cleared` : "Not entered"}</div>
                <span className="campaignChevron" aria-hidden="true">{open ? "▴" : "▾"}</span>
            </div>
        </button>
        {open && <div className="campaignSectionBody">
            <div className="campaignThreeStar">
                <label><strong>Highest mission cleared </strong>
                    <select value={value} onChange={e => update(Number(e.target.value))}>
                        <option value={0}>Not entered</option>
                        {Array.from({length: track.finalBattle}, (_, i) =>
                            <option key={i} value={i+1}>{i+1 === track.finalBattle ? `${i+1} — Complete` : i+1}</option>)}
                    </select>
                </label>
                <small>Saved in this browser. Optional B missions and stars do not count.</small>
            </div>
            {track.content}
        </div>}
    </section>;
}

type Props = {
    events: EventTrack[];
    sections: Array<{ name: string; finalBattle: number | null; content: ReactNode }>;
    inProgressContent: ReactNode;
};

function CampaignTabs({label, tabs, empty}: {
    label: string;
    tabs: Array<{label: string; content: ReactNode}>;
    empty: string;
}) {
    const [selection, setSelection] = useState("");
    const first = tabs[0];
    if (!first) return <p className="empty">{empty}</p>;

    // A clear or reset can move the selected campaign into the other status.
    const active = tabs.some(tab => tab.label === selection) ? selection : first.label;
    return <ViewTabs label={label} tabs={tabs} defaultTab={first.label}
        selectedTab={active} onSelect={setSelection}/>;
}

export default function CampaignStatusTabs({ events, sections, inProgressContent }: Props)
{

    const [clears, setClears] = useState<Record<string, number>>({});
    useEffect(() => {
        setClears(Object.fromEntries(events.map(({name, finalBattle}) => {
            const value = Number(window.localStorage.getItem(eventKey(name)));
            return [name, Number.isInteger(value) && value > 0 && value <= finalBattle ? value : 0];
        })));
    }, [events]);

    const [threeStarProgress, setThreeStarProgress] = useState<Record<string, number | null>>({});

    useEffect(() =>
    {

        const progress = Object.fromEntries(sections.map(({ name }) =>
        {

            const stored = window.localStorage.getItem(campaignThreeStarStorageKey(name));
            const parsed = stored ? Number(stored) : NaN;
            return [name, Number.isInteger(parsed) && parsed > 0 ? parsed : null];

        }));
        setThreeStarProgress(progress);

        function onProgress(event: Event)
        {

            const detail = (event as CustomEvent<{ campaign: string; value: number | null }>).detail;
            if (detail && sections.some(section => section.name === detail.campaign))
            {

                setThreeStarProgress(current => ({ ...current, [detail.campaign]: detail.value }));

            }

        }

        window.addEventListener(CAMPAIGN_THREE_STAR_EVENT, onProgress);
        return () => window.removeEventListener(CAMPAIGN_THREE_STAR_EVENT, onProgress);

    }, [sections]);

    function campaignTabs(complete: boolean) {
        const tabs: Array<{label: string; content: ReactNode}> = [];
        if (!complete && inProgressContent) tabs.push({label: "Priorities", content: inProgressContent});
        for (const {name, finalBattle, content} of sections) {
            if (campaignThreeStarComplete(threeStarProgress[name], finalBattle) === complete)
                tabs.push({label: name, content});
        }
        const tracks = events.filter(track => (clears[track.name] === track.finalBattle) === complete);
        for (const [label, group] of Object.entries(Object.groupBy(tracks, track => track.event))) {
            tabs.push({label, content: group?.map(track =>
                <EventSection key={track.name} track={track} value={clears[track.name] ?? 0}
                    update={value => {
                        window.localStorage.setItem(eventKey(track.name), String(value));
                        setClears(current => ({...current, [track.name]: value}));
                    }}/>)});
        }
        return tabs;
    }

    return <ViewTabs label="Campaign status" defaultTab="In progress" tabs={[
        { label: "In progress", content: <CampaignTabs label="Campaigns in progress" tabs={campaignTabs(false)} empty="All tracked campaigns completed."/> },
        { label: "Completed", content: <CampaignTabs label="Completed campaigns" tabs={campaignTabs(true)} empty="No completed campaigns yet."/> }
    ]}/>;

}
