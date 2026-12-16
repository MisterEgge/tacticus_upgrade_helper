import type {RosterUnit} from "../lib/report";
import {campaignRankGap} from "../../src/domain/campaigns";
import AbilityIcon from "../components/AbilityIcon";
import CharacterName, {CharacterPortrait} from "../components/CharacterName";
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

type CardMember = Pick<Member,"name" | "id"> & {role?: string | undefined};

export function CampaignCards({title,members}: {title:string; members:CardMember[]}) {
    return <section className="campaignCards">
        <h2>{title}</h2>
        {members.length ? <ul>
            {members.map(({name,id,role}) => <li key={id ?? name}>
                <CharacterPortrait name={name} id={id}/>
                <div><strong>{name}</strong>{role && <small className="campaignRole">{role}</small>}</div>
            </li>)}
        </ul> : <p>Shard drops haven’t been verified yet.</p>}
    </section>;
}

export default function RequiredCharacters({members, event = false}: {members: Member[]; event?: boolean}) {
    const goal = event ? "Rank Cap" : "3★ Rank Goal";
    return <table className="campaignRoster">
        <thead><tr><th>Character</th><th>Current Rank</th><th>{goal}</th><th>Active / Passive</th></tr></thead>
        <tbody>{members.map(({name,id,unit,rank,active,passive}) => {
            const gap = campaignRankGap(unit?.rank,rank);
            return <tr key={name}>
                <td><CharacterName name={name} id={id}/></td>
                <td data-label="Current Rank">{unit ? <span className={gap === 0 ? "campaignCurrent reached" : "campaignCurrent"}>
                    <RankBadge rank={unit.rank}/>
                    {gap === 0 && <span className="campaignCheck" role="img" aria-label="Goal reached"/>}
                </span> : id ? "Not owned" : "Unknown"}</td>
                <td data-label={goal}>{rank ? <RankBadge rank={rank}/> : "Under review"}</td>
                <td data-label="Active / Passive"><span className="abilityPair">
                    <AbilityIcon id={id} name={name} kind="active" level={unit?.abilities[0]?.level} target={active}/>
                    <AbilityIcon id={id} name={name} kind="passive" level={unit?.abilities[1]?.level} target={passive}/>
                </span></td>
            </tr>;
        })}</tbody>
    </table>;
}
