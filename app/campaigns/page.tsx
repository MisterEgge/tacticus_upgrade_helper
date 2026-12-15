import { eventTracks } from "../../src/domain/campaignEvents";
import RankBadge from "../components/RankBadge";
import Nav from "../components/Nav";
import ReferenceDetails from "../components/ReferenceDetails";
import CharacterName from "../components/CharacterName";
import CampaignSection from "./CampaignSection";
import EventSection from "./EventSection";
import { getReport } from "../lib/report";
import { getCampaignEvidence, getCharacterCatalog } from "../lib/catalog";
import {campaignRankGap} from "../../src/domain/campaigns";
import {getCampaignPlan} from "../lib/campaignPlan";
import ViewTabs from "../components/ViewTabs";
import AbilityIcon from "../components/AbilityIcon";

export default async function Campaigns()
{

    const [report,catalog,evidence]=await Promise.all([getReport(),getCharacterCatalog(),getCampaignEvidence()]);
    if (!report) return <main><Nav/><div className="empty">Account data unavailable. Run <code>npm run refresh</code>.</div></main>;
    const plan=await getCampaignPlan(report,catalog);
    const tabs = plan.map(({name, regular, regularFinal, goals, progress, finalBattle, characters, recommendations}) => {
        const priorities = recommendations.length ? <div className="campaignPriorities">
            <h3>Upgrade priorities</h3>
            <ol>{recommendations.map(row => <li key={row.characterId}>
                <CharacterName name={row.characterName} id={row.characterId}/>
                <span>{row.currentRank != null && <RankBadge rank={row.currentRank}/>} → <RankBadge rank={row.targetRank}/></span>
                <span>{row.reason}</span>
            </li>)}</ol>
        </div> : null;
        return {label: name, group: name.endsWith(" Mirror") ? "mirror" : "standard", content: <>
            <CampaignSection mode="Regular" name={name} finalBattle={regularFinal}
                confirmed={regular?.highestConfirmedThreeStarBattle ?? null}
                progressLabel={<>{regular?.highestCompletedBattle ?? "Unknown"}<strong> of {regularFinal ?? "?"} missions cleared</strong></>}>
                <div className="tableWrap"><table>
                    <thead><tr><th>Required character</th><th>Current rank</th><th>3★ rank goal</th><th>Active / Passive</th></tr></thead>
                    <tbody>{characters.map(({character,unit}) => {
                        const rank = goals?.ranks[character.name];
                        const gap = campaignRankGap(unit?.rank, rank);
                        return <tr key={character.id}>
                            <td><CharacterName name={character.name} id={character.id}/></td>
                            <td>{unit ? <RankBadge rank={unit.rank}/> : "Not owned"}</td>
                            <td>{rank ? <>
                                <RankBadge rank={rank}/>
                                {gap !== null && <small>{gap === 0 ? "Goal met" : `${gap} rank step${gap === 1 ? "" : "s"} left`}</small>}
                            </> : "Under review"}</td>
                            <td><span className="abilityPair">
                                <AbilityIcon id={character.id} kind="active" level={unit?.abilities[0]?.level}/>
                                <AbilityIcon id={character.id} kind="passive" level={unit?.abilities[1]?.level}/>
                            </span></td>
                        </tr>;
                    })}</tbody>
                </table></div>
                {goals && <ReferenceDetails label="How we chose these 3★ goals">
                    <p>{goals.note}</p>
                    <a href={goals.guide} target="_blank" rel="noreferrer">Terminus Maximus guide</a>
                    {goals.reports.map((url, i) => <span key={url}> · <a href={url} target="_blank" rel="noreferrer">Community discussion {i + 1}</a></span>)}
                </ReferenceDetails>}
            </CampaignSection>
            <CampaignSection mode="Elite" name={name} finalBattle={finalBattle}
                confirmed={progress?.highestConfirmedThreeStarBattle ?? null} priorities={priorities}
                progressLabel={<>{progress?.highestCompletedBattle ?? "Unknown"}<strong> of {finalBattle ?? "?"} missions cleared</strong></>}>
                <div className="tableWrap"><table><thead><tr><th>Character</th><th>Rank</th><th>Elite target</th><th>Active / Passive</th><th>Role</th></tr></thead>
                    <tbody>{characters.map(({character,unit,target}) =>
                    {

                        const rankMet = Boolean(unit && campaignRankGap(unit.rank,target?.rank)===0);
                        return <tr key={character.id}>
                            <td><CharacterName name={character.name} id={character.id}/></td>
                            <td><strong>{unit ? <RankBadge rank={unit.rank}/> : "Not in account roster"}</strong></td>
                            <td><strong>{target?.rank ? <RankBadge rank={target.rank}/> : "RESEARCHING"}</strong>{!rankMet && target?.rank ? <small>{target.confidence ?? "Unknown"} confidence · {unit ? `${campaignRankGap(unit.rank, target.rank) ?? "?"} rank step(s) remaining` : "current rank unavailable"}</small> : null}</td>
                            <td><span className="abilityPair">
                                <AbilityIcon id={character.id} kind="active" level={unit?.abilities[0]?.level} target={target?.active}/>
                                <AbilityIcon id={character.id} kind="passive" level={unit?.abilities[1]?.level} target={target?.passive}/>
                            </span></td>
                            <td><strong>{target?.role ?? "Unreviewed"}</strong><ReferenceDetails label="Target details"><p>{target?.note ?? "Campaign-specific Elite 3★ research pending."}</p>{target?.evidence?.length ? <small>Evidence: {target.evidence.map((id, index) => { const source = evidence.sources[id]; return source ? <span key={id}>{index ? " · " : ""}<a href={source.url} target="_blank" rel="noreferrer">{source.title}</a></span> : null; })}</small> : null}</ReferenceDetails></td>
                        </tr>;

                    })}</tbody>
                </table></div>
            </CampaignSection>
        </>};
    });
    const eventSections = eventTracks.map(({event, name, required, finalBattle, rank, rarity, ability}) => ({
        event, name, finalBattle,
        content: <>
            <p>Final cap · {rarity} · {rank} · {ability}/{ability}</p>
            <div className="tableWrap"><table>
                <thead><tr><th>Required character</th><th>Rank</th><th>Active / Passive</th></tr></thead>
                <tbody>{required.map(characterName => {
                    const character = catalog.characters.find(row => row.name === characterName);
                    const unit = report.roster.find(row => row.id === character?.id);
                    return <tr key={characterName}>
                        <td><CharacterName name={characterName} id={character?.id}/></td>
                        <td>{unit ? <RankBadge rank={unit.rank}/> : character ? "Not owned" : "Unknown"}</td>
                        <td><span className="abilityPair">
                            <AbilityIcon id={character?.id} name={characterName} kind="active" level={unit?.abilities[0]?.level} target={ability}/>
                            <AbilityIcon id={character?.id} name={characterName} kind="passive" level={unit?.abilities[1]?.level} target={ability}/>
                        </span></td>
                    </tr>;
                })}</tbody>
            </table></div>
        </>,
    }));
    for (const [label, tracks] of Object.entries(Object.groupBy(eventSections, track => track.event))) {
        tabs.push({label, group: "event", content: <>{tracks?.map(track => <EventSection key={track.name} track={track}/>)}</>});
    }
    return <main>
        <Nav/>
        <header><div><h1>Campaign Planner</h1>
            <p className="sub">Choose a campaign to track missions and plan character upgrades.</p>
            <ReferenceDetails label="About campaign goals"><p>Ability icons show the current level and, when available, the goal after the slash. Gold marks active abilities and blue marks passives.</p><p>3★ rank goals combine campaign guides and player reports. You may clear earlier depending on abilities, gear, positioning and teammates. Elite has separate targets. Event caps do not affect priorities.</p></ReferenceDetails>
        </div></header>
        {tabs[0] && <div className="campaignTabs"><ViewTabs label="Campaigns" defaultTab={tabs[0].label} tabs={tabs}/></div>}
    </main>;
}
