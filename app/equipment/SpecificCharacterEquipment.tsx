"use client";

import {useState} from "react";
import CollapsibleSection from "../components/CollapsibleSection";
import CharacterName from "../components/CharacterName";
import EquipmentSlot from "../components/EquipmentSlot";
import RarityBadge from "../components/RarityBadge";
import ResourceName from "../components/ResourceName";
import type {ReallocationProps} from "../reallocation/ReallocationPlanner";
import {equippedUpgrades} from "../../src/domain/equippedUpgrades";
import type {GearRole} from "../../src/domain/legendaryReallocation";
import {PRIORITY_LABELS, type PriorityMode} from "../../src/domain/playerPriorities";

export default function SpecificCharacterEquipment({context, roles, protectedRoles, warUnknown}: {
    context: ReallocationProps;
    roles: Record<string, PriorityMode[]>;
    protectedRoles: ReadonlyMap<string, GearRole>;
    warUnknown: boolean;
}) {
    const [query, setQuery] = useState("");
    const [selectedId, setSelectedId] = useState("");
    const characters = new Map(context.characters.map(character => [character.id, character]));
    const units = context.units.filter(unit => characters.has(unit.id) || unit.items.length > 0);
    const recipient = units.find(unit => unit.id === selectedId);
    const search = query.trim().toLowerCase();
    const matches = !recipient && search
        ? units.filter(unit => unit.name.toLowerCase().includes(search)).sort((a, b) => a.name.localeCompare(b.name))
        : [];
    const preferences = context.planningPreferences;
    const recipientScore = recipient ? protectedRoles.get(recipient.name)?.priority ?? 0 : 0;

    function donorStatus(donor: ReallocationProps["units"][number]) {
        const role = protectedRoles.get(donor.name);
        const pin = preferences?.characters.indexOf(donor.id) ?? -1;
        const campaignLabel = context.campaignNames.includes(donor.name) ? PRIORITY_LABELS.campaign
            : context.campaignUnknown.includes(donor.name) ? "Campaign progress unknown"
            : context.campaignHelpers?.includes(donor.name) ? "Campaign helper" : undefined;
        const priorities = preferences?.modes.flatMap((mode, index) =>
            roles[donor.name]?.includes(mode) ? [`Priority ${index + 1} · ${mode === "campaign" ? campaignLabel ?? "Campaign" : PRIORITY_LABELS[mode]}`] : []) ?? [];
        const campaignShown = preferences?.modes.includes("campaign") && roles[donor.name]?.includes("campaign");
        const score = role?.priority ?? 0;
        const caution = warUnknown || pin >= 0 || role?.donationBlocked || score > 0 && score >= recipientScore;
        const noActivePriority = !role && !campaignLabel && pin < 0 && !priorities.length;
        return {role, pin, campaignLabel, priorities, campaignShown, caution, eligible: !caution && noActivePriority};
    }

    return <>
        <input className="equipmentSearch" type="search" aria-label="Search owned characters" placeholder="Search owned characters…" value={query} onChange={event => {
            setQuery(event.target.value);
            setSelectedId("");
        }}/>
        {!recipient && (matches.length ? <ul className="equipmentCharacterMatches">{matches.map(unit => <li key={unit.id}>
            <button type="button" onClick={() => {setSelectedId(unit.id); setQuery(unit.name);}}>
                <CharacterName name={unit.name} id={unit.id}/>
            </button>
        </li>)}</ul> : <p className="sub">{search ? "No owned characters match." : "Search for a character to see their equipped gear and swap options."}</p>)}
        {recipient && <section className="characterGearUpgrades" aria-label={`${recipient.name} equipment upgrades`}>
            <h2>{recipient.name}’s current gear</h2>
            {!recipient.items.length && <p className="sub">No equipped gear in the synced roster.</p>}
            {equippedUpgrades(recipient, characters.get(recipient.id), units, context.equipment).map(({current, equipped, candidates}) => {
                const swaps = candidates.map(candidate => ({...candidate, status: donorStatus(candidate.donor)}));
                const bestEligibleLevel = swaps.find(swap => swap.status.eligible)?.item.level;
                return <CollapsibleSection className="characterGearSlot" key={`${recipient.id}:${current.slotId}`} heading="h3" defaultOpen={false}
                    title={<><EquipmentSlot slotId={current.slotId}/> <ResourceName id={current.id} name={equipped?.name ?? current.name ?? current.id}/></>}
                    summary={<span className="gearSwapSummary">
                        <GearLevel rarity={equipped?.rarity ?? current.rarity ?? "Unknown"} level={current.level}/>
                        <small>{candidates.length} swap {candidates.length === 1 ? "option" : "options"}</small>
                    </span>}>
                    {candidates.length ? <div className="tableWrap"><table aria-label={`Swap options for ${equipped?.name ?? current.name ?? current.id}`}>
                        <thead><tr><th>Take from</th><th>Upgrade</th><th>Account priority</th></tr></thead>
                        <tbody>{swaps.map(({donor, item, definition, status}) => {
                            const {role, pin, campaignLabel, priorities, campaignShown, caution, eligible} = status;
                            const recommended = eligible && item.level === bestEligibleLevel;
                            return <tr key={`${donor.id}:${item.slotId}`} className={caution ? "gearSwapCaution" : recommended ? "gearSwapRecommended" : undefined}>
                                <td><CharacterName name={donor.name} id={donor.id}/>{item.slotId !== current.slotId && <EquipmentSlot slotId={item.slotId}/>}</td>
                                <td><ResourceName id={item.id} name={definition.name ?? item.name ?? item.id}/><GearLevel rarity={definition.rarity} level={item.level}/></td>
                                <td>{pin >= 0 && <small>Pinned character {pin + 1}</small>}{priorities.map(label => <small key={label}>{label}</small>)}
                                    {campaignLabel && !campaignShown && <small>{campaignLabel}</small>}
                                    {!campaignLabel && pin < 0 && !priorities.length && <small>{role?.label ?? "No active priority"}</small>}
                                    {caution && <strong className="gearSwapWarning">Not Recommended</strong>}
                                    {recommended && <strong className="gearSwapRecommendedLabel">Recommended</strong>}
                                    {warUnknown && <small>Saved War teams unavailable</small>}
                                </td>
                            </tr>;
                        })}</tbody>
                    </table></div> : <p className="sub">No equipped upgrades found.</p>}
                </CollapsibleSection>
            })}
        </section>}
    </>;
}

function GearLevel({rarity, level}: {rarity: string; level: number}) {
    return <small className="gearSwapLevel"><RarityBadge rarity={rarity} decorative/> {rarity} · Level {level}</small>;
}
