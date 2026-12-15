"use client";

import {useState} from "react";
import manifest from "../../public/abilities/manifest.json";
import {formatAbilityName} from "../../src/domain/abilities";
import {abilityTargetMet, formatAbilityTarget} from "../../src/domain/targetDisplay";

type Pair = {name: string; active: string; passive: string};
const byId: Record<string, Pair> = manifest.characters;
const byName = new Map(Object.values(byId).map(pair => [pair.name, pair]));

type Props = {
    id?: string | undefined;
    name?: string | undefined;
    kind: "active" | "passive";
    level: number | null | undefined;
    target?: number | string | null | undefined;
    label?: string;
};

export default function AbilityIcon({id, name, kind, level, target, label}: Props) {
    const pair = (id && byId[id]) || (name && byName.get(name));
    const ability = pair && pair[kind];
    const [failed, setFailed] = useState<string>();
    const value = formatAbilityTarget(level, target);
    const title = `${kind === "active" ? "Active" : "Passive"}${ability ? " · " + formatAbilityName(ability) : ""} · ${value}`;
    return <span className={`abilityIcon ${kind}${abilityTargetMet(level,target) ? " met" : ""}`}
        role="img" aria-label={label ?? title} title={title}>
        {ability && failed !== ability
            ? <img src={`/abilities/${ability}.png`} alt="" loading="lazy" onError={() => setFailed(ability)}/>
            : <span className="abilityFallback">{kind === "active" ? "A" : "P"}</span>}
        <span className="abilityValue">{value}</span>
    </span>;
}
