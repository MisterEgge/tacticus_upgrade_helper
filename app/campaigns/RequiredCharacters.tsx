import type {RosterUnit} from "../lib/report";
import {campaignRankGap} from "../../src/domain/campaigns";
import AbilityIcon from "../components/AbilityIcon";
import CharacterName from "../components/CharacterName";
import RankBadge from "../components/RankBadge";

type Member = {
    name: string;
    id: string | undefined;
    unit: RosterUnit | undefined;
    role: string | undefined;
    rank: string | undefined;
    active: string | number | undefined;
    passive: string | number | undefined;
};

export default function RequiredCharacters({members, event = false}: {members: Member[]; event?: boolean}) {
    const goal = event ? "Rank Cap" : "3★ Rank Goal";
    return <table className="campaignRoster">
        <caption>Required Characters</caption>
        <thead><tr><th>Character</th><th>Current Rank</th><th>{goal}</th><th>Active / Passive</th></tr></thead>
        <tbody>{members.map(({name,id,unit,role,rank,active,passive}) => {
            const gap = campaignRankGap(unit?.rank,rank);
            return <tr key={name}>
                <td>
                    <CharacterName name={name} id={id}/>
                    <small className="campaignRole">{role}</small>
                </td>
                <td data-label="Current Rank">{unit ? <RankBadge rank={unit.rank}/> : id ? "Not owned" : "Unknown"}</td>
                <td data-label={goal}>
                    {rank ? <span className={gap === 0 ? "campaignGoal reached" : "campaignGoal"}>
                        <RankBadge rank={rank}/>
                        {gap === 0 && <span className="campaignCheck" role="img" aria-label="Goal reached">✓</span>}
                    </span> : "Under review"}
                    {!event && gap !== null && gap > 0 && <small>{gap} step{gap === 1 ? "" : "s"} left</small>}
                </td>
                <td data-label="Active / Passive"><span className="abilityPair">
                    <AbilityIcon id={id} name={name} kind="active" level={unit?.abilities[0]?.level} target={active}/>
                    <AbilityIcon id={id} name={name} kind="passive" level={unit?.abilities[1]?.level} target={passive}/>
                </span></td>
            </tr>;
        })}</tbody>
    </table>;
}
