"use client";

import { Fragment, useEffect, useState, type ReactNode } from "react";
import { CAMPAIGN_THREE_STAR_EVENT, campaignThreeStarComplete, campaignThreeStarStorageKey } from "../../src/domain/campaigns";
import ViewTabs from "../components/ViewTabs";

type EventTrack = {name: string; finalBattle: number; content: ReactNode};
const eventKey = (name: string) => `tacticus:campaign-event:${name}`;

function EventSection({track, value, update}: {
    track: EventTrack;
    value: number;
    update: (value: number) => void;
}) {
    const [open, setOpen] = useState(false);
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

export default function CampaignStatusTabs({ events, sections, inProgressContent }: Props)
{

    const [clears, setClears] = useState<Record<string, number>>({});
    useEffect(() => {
        setClears(Object.fromEntries(events.map(({name, finalBattle}) => {
            const value = Number(window.localStorage.getItem(eventKey(name)));
            return [name, Number.isInteger(value) && value > 0 && value <= finalBattle ? value : 0];
        })));
    }, [events]);

    function renderEvents(complete: boolean) {
        return events.filter(track => (clears[track.name] === track.finalBattle) === complete)
            .map(track => <EventSection key={track.name} track={track} value={clears[track.name] ?? 0}
                update={value => {
                    window.localStorage.setItem(eventKey(track.name), String(value));
                    setClears(current => ({...current, [track.name]: value}));
                }}/>);
    }
    const pendingEvents = renderEvents(false);
    const completedEvents = renderEvents(true);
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

    const completed = sections.filter(section => campaignThreeStarComplete(threeStarProgress[section.name], section.finalBattle));
    const inProgress = sections.filter(section => !campaignThreeStarComplete(threeStarProgress[section.name], section.finalBattle));

    return <ViewTabs label="Campaign status" defaultTab="In progress" tabs={[
        { label: "In progress", content: <>{inProgressContent}{inProgress.map(section => <Fragment key={section.name}>{section.content}</Fragment>)}{pendingEvents}{!pendingEvents.length && inProgress.length === 0 ? <p className="empty">All tracked campaigns completed.</p> : null}</> },
        { label: "Completed", content: <>{completed.map(section => <Fragment key={section.name}>{section.content}</Fragment>)}{completedEvents}{!completedEvents.length && completed.length === 0 ? <p className="empty">No completed campaigns yet.</p> : null}</> }
    ]}/>;

}
