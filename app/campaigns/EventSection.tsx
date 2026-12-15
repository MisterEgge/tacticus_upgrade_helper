"use client";

import { useEffect, useState, type ReactNode } from "react";
import { CAMPAIGN_THREE_STAR_EVENT, campaignThreeStarComplete, campaignThreeStarStorageKey } from "../../src/domain/campaigns";


type EventTrack = {event: string; name: string; finalBattle: number; content: ReactNode};
const eventKey = (name: string) => `tacticus:campaign-event:${name}`;

export default function EventSection({track}: {track: EventTrack}) {
    const key = eventKey(track.name);
    const [value, setValue] = useState(0);
    useEffect(() => {
        const saved = Number(window.localStorage.getItem(key));
        setValue(Number.isInteger(saved) && saved > 0 && saved <= track.finalBattle ? saved : 0);
    }, [key, track.finalBattle]);
    function update(next: number) {
        window.localStorage.setItem(key, String(next));
        setValue(next);
    }
    const [open, setOpen] = useState(true);
    return <section className="panel detailPanel campaignSection">
        <button type="button" className="campaignSectionToggle" aria-expanded={open} onClick={() => setOpen(!open)}>
            <div><p className="eyebrow">Campaign Event</p><h2>{track.name}</h2>
                {value === track.finalBattle && <strong className="campaignComplete">✓ 100% complete</strong>}</div>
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
