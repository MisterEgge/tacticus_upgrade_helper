"use client";

import {useEffect, useState, type ReactNode} from "react";
import {
    challenges, eventMissions, eventSummary, mainMissions, milestones,
    readEventProgress, setEventMission, trackMilestones,
    type EventMode, type EventProgress, type Milestone
} from "../../src/domain/campaignEvents";

type EventTrack = {name: string; mode: EventMode; content: ReactNode};

export default function EventSection({track}: {track: EventTrack}) {
    const key = `tacticus:campaign-event:${track.name}`;
    const [progress, setProgress] = useState<EventProgress>({});
    const [open, setOpen] = useState(true);
    const [editing, setEditing] = useState(false);
    const [through, setThrough] = useState(mainMissions.length);
    const [award, setAward] = useState<Milestone>("Cleared");
    const [message, setMessage] = useState("");
    const options = trackMilestones(track.mode);
    const {gold, cleared, challengeGold, complete} = eventSummary(progress);

    useEffect(() => {
        const saved = readEventProgress(window.localStorage.getItem(key),track.mode);
        setProgress(saved);
        setOpen(!eventSummary(saved).complete);
    }, [key,track.mode]);

    function save(next: EventProgress, feedback: string) {
        window.localStorage.setItem(key, JSON.stringify(next));
        setProgress(next);
        setMessage(feedback);
    }

    function applyThrough() {
        const next = {...progress};
        for (const mission of mainMissions.slice(0,through)) {
            const current = next[mission];
            if (!current || milestones.indexOf(current) < milestones.indexOf(award)) next[mission] = award;
        }
        save(next, `Saved through mission ${through}. Higher milestones kept.`);
    }

    function missionControl(mission: string) {
        return <label key={mission} className="eventMission">
            <strong>{mission}</strong>
            <select aria-label={`${track.name} mission ${mission}`} data-award={progress[mission]}
                value={progress[mission] ?? ""} onChange={event => {
                    const selected = options.find(option => option === event.target.value);
                    save(setEventMission(progress,mission,selected), `Mission ${mission} updated.`);
                }}>
                <option value="">Not entered</option>
                {options.map(option => <option key={option}>{option}</option>)}
            </select>
        </label>;
    }

    return <section className="panel detailPanel campaignSection eventSection">
        <button type="button" className="campaignSectionToggle" aria-expanded={open} onClick={() => setOpen(!open)}>
            <div><p className="eyebrow">Campaign Event</p><h2>{track.name}</h2>
                {complete && <strong className="campaignComplete">✓ 100% complete</strong>}</div>
            <div className="campaignSectionStatus">
                <div className="power">{gold}/{eventMissions.length} Gold
                    <small>{cleared}/{mainMissions.length} cleared · {challengeGold}/{challenges.length} B Gold</small>
                </div>
                <span className="campaignChevron" aria-hidden="true">{open ? "▴" : "▾"}</span>
            </div>
        </button>
        {open && <div className="campaignSectionBody">
            <div className="campaignThreeStar eventTracker">
                <strong>Main missions</strong>
                <label>Through mission <select value={through} onChange={e => setThrough(Number(e.target.value))}>
                    {mainMissions.map(number => <option key={number}>{number}</option>)}
                </select></label>
                <label>Milestone <select data-award={award} value={award} onChange={e => setAward(e.target.value as Milestone)}>
                    {options.map(option => <option key={option}>{option}</option>)}
                </select></label>
                <button type="button" onClick={applyThrough}>Apply</button>
                <small>Updates main missions from 1 through the selected number. Higher milestones stay in place. Saved in this browser.</small>
                <details onToggle={e => setEditing(e.currentTarget.open)}>
                    <summary>Edit individual missions · {gold-challengeGold}/{mainMissions.length} Gold</summary>
                    {editing && <div className="eventMissionGrid">{mainMissions.map(missionControl)}</div>}
                </details>
                <strong>Challenge missions</strong>
                <div className="eventMissionGrid">{challenges.map(missionControl)}</div>
                <small>Full completion requires Gold on all {eventMissions.length} missions, including the B challenges.
                    {track.mode === "Extremis" ? " Extremis only awards Gold." : " A three-medal clear can still be missing Gold."}
                    {" "}Earn Gold with a Lightning Victory, no borrowed characters and no losses.</small>
                <small role="status">{message}</small>
            </div>
            {track.content}
        </div>}
    </section>;
}
