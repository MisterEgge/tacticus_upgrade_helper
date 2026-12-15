"use client";

import {useEffect, useState} from "react";
import {RANK_NAMES} from "../../src/domain/ranks";

export default function RankGoal({campaign, character, current}: {
    campaign: string; character: string; current: number;
}) {
    const key = `tacticus:regular-goal:${campaign}:${character}`;
    const [goal, setGoal] = useState("");
    useEffect(() => setGoal(localStorage.getItem(key) ?? ""), [key]);
    const remaining = Number(goal) - current;
    return <>
        <select aria-label={`${character} rank goal`} value={goal} onChange={event => {
            const next = event.target.value;
            setGoal(next);
            if (next) localStorage.setItem(key, next);
            else localStorage.removeItem(key);
        }}>
            <option value="">Set goal</option>
            {RANK_NAMES.map((rank, index) => <option key={rank} value={index} disabled={index <= current}>{rank}</option>)}
        </select>
        {goal && <small>{remaining > 0 ? `${remaining} rank steps left` : "Goal met"}</small>}
    </>;
}
