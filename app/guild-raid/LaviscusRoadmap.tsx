import AbilityIcon from "../components/AbilityIcon";
import RankText from "../components/RankText";
import RaidRarityPlan from "./RaidRarityPlan";
import type {OrbInventory} from "../../src/domain/orbPlanner";
import ReferenceDetails from "../components/ReferenceDetails";
import CollapsibleSection from "../components/CollapsibleSection";
import Link from "next/link";
import { rankName } from "../../src/domain/ranks";
import { LAVISCUS_ROADMAP_SOURCE, nextRoadmapTargets, roadmapTargetMet, type RoadmapTarget } from "../../src/domain/laviscusRoadmap";
import { selectedRaidRoadmap, type RaidUpgradeMember } from "../../src/domain/raidRoadmap";
import { raidAbilityStep } from "../../src/domain/raidAbilityStep";
import type { RosterUnit } from "../lib/report";

function TargetDetails({target,unit}: {target: RoadmapTarget; unit: RosterUnit | undefined})
{
    if (!unit) return <span>Not owned · cannot build this checkpoint yet</span>;
    const lines: string[] = [];
    if (target.rank !== undefined) lines.push(unit.rank >= target.rank ? `${rankName(target.rank)} target met` : `${rankName(unit.rank)} → ${rankName(target.rank)}`);
    if (target.rarity) lines.push(unit.rarity === target.rarity ? `${target.rarity} target met` : `${unit.rarity} → ${target.rarity}`);
    const abilities = [["active", 0, target.name === "Biovore" ? "Primary" : "Active"], ["passive", 1, target.name === "Biovore" ? "Secondary" : "Passive"]] as const;
    const ordered = ["Kariyan", "Gulgortz", "Kharn"].includes(target.name) ? [...abilities].reverse() : abilities;
    return <span><RankText text={lines.join(" · ")}/>{ordered.map(([key,index,label]) => {
        const goal = target[key];
        if (goal === undefined) return null;
        const current = unit.abilities[index]?.level;
        return <span className="roadmapAbility" key={key}>
            <AbilityIcon id={unit.id} name={unit.name} kind={key} level={current} target={goal}/>
            {current != null && current < goal && target.name !== "Biovore" &&
                <small>{label} · {raidAbilityStep(current, String(goal), unit.xpLevel, unit.rarity)}</small>}
        </span>;
    })}</span>;
}

export default function LaviscusRoadmap({ roster, members, machine, orbInventory }: { roster: RosterUnit[]; members: RaidUpgradeMember[]; machine?: string | undefined;orbInventory?:OrbInventory|null|undefined })
{
    const units = new Map(roster.map(unit => [unit.name, unit]));
    const useMythicBiovore=machine==="Biovore"&&roster.some(unit=>unit.id==="tyranBiovore"&&unit.rarity==="Mythic")&&members.some(member=>units.get(member.name)?.rarity==="Mythic");
    const checkpoints = selectedRaidRoadmap(members, useMythicBiovore);
    const laviscus = members.some(member => member.name === "Laviscus");
    const work = nextRoadmapTargets(checkpoints, roster);
    const next = work?.checkpoint ?? null;
    const hasWork = checkpoints.length > 0;

    return <CollapsibleSection title="Raid team roadmap" summary={next ? `Do next · checkpoint ${next}` : hasWork ? "All selected targets met" : "Unlock lineup"} className="panel detailPanel roadmapPanel">
        <div className="roadmapNow"><h3>Do next · checkpoint {next ?? (hasWork ? "complete" : "unlock lineup")}</h3>{work?.targets.length ? <><div className="roadmapNowGrid">{work.targets.map(target =>
        {
            const unit = units.get(target.name);
            return <div className="roadmapNowItem" key={target.name}><strong>{target.name}</strong><TargetDetails target={target} unit={unit}/></div>;
        })}</div></> : <p>{hasWork ? "All selected lineup checkpoints are met." : "Unlock selected characters to begin their upgrade plan."}</p>}</div>
        <RaidRarityPlan roster={roster} members={members} checkpoints={checkpoints} inventory={orbInventory}/>
        <div className="roadmapList">{checkpoints.map(checkpoint =>
        {
            const complete = checkpoint.targets.length > 0 && checkpoint.targets.every(target => roadmapTargetMet(target, units.get(target.name)));
            return <details className="roadmapCheckpoint" key={checkpoint.number}><summary><span className="campaignChevron" aria-hidden="true">⌄</span><span><strong>Checkpoint {checkpoint.number}: <RankText text={checkpoint.title}/></strong><small>{complete ? "Target met" : checkpoint.number === next ? "Work on this next" : "Later goal"}</small></span></summary><div className="roadmapTargets">{checkpoint.targets.length ? checkpoint.targets.map(target =>
                {
                    const unit = units.get(target.name);
                    return <div className="roadmapTarget" key={target.name}><strong>{unit && target.name !== "Biovore" ? <Link href={`/characters/${encodeURIComponent(unit.id)}`}>{target.name}</Link> : target.name}</strong><TargetDetails target={target} unit={unit}/></div>;
                }) : <p>Choose an owned buffer to see account-specific targets.</p>}</div></details>;
        })}</div>
        <div className="roadmapIntro"><ReferenceDetails label="Roadmap source and ability order"><p>This is an account plan adapted from <a href={LAVISCUS_ROADMAP_SOURCE} target="_blank" rel="noreferrer">the Laviscus source roadmap</a>. Selected source characters keep their documented checkpoints. Other selected characters use Gold I → Diamond I → Diamond III → Adamantine II planning stages and their own ability guidance. These ranks are planning goals, not verified boss minimums; the ability targets below retain each target's evidence. Unselected and unowned characters are excluded from current upgrade work.</p><p>Kariyan, Boss, and Khârn passive before active; Biovore primary before secondary. Biovore is a separate machine of war, not a sixth lineup character. Mine placement can help at low levels. The Biovore checkpoints appear when your selected Mythic Biovore and at least one Mythic attacker can use its damage bonus. {machine ? `The selected machine is ${machine}; upgrade targets for other machines need research.` : "No owned machine selected."}</p></ReferenceDetails></div>
    </CollapsibleSection>;
}
