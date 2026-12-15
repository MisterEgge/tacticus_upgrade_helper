import { eventTracks } from "../../src/domain/campaignEvents";
import RankBadge from "../components/RankBadge";
import CampaignRecommendationGroup from "./CampaignRecommendationGroup";
import CampaignRecommendations from "./CampaignRecommendations";
import Nav from "../components/Nav";
import ReferenceDetails from "../components/ReferenceDetails";
import CharacterName from "../components/CharacterName";
import CampaignSection from "./CampaignSection";
import CampaignStatusTabs from "./CampaignStatusTabs";
import ThreeStarProgress from "./ThreeStarProgress";
import { getReport } from "../lib/report";
import { getCampaignEvidence, getCharacterCatalog } from "../lib/catalog";
import {campaignRankGap} from "../../src/domain/campaigns";
import {getCampaignPlan} from "../lib/campaignPlan";
import Link from "next/link";
import { formatAbilityTarget } from "../../src/domain/targetDisplay";

export default async function Campaigns()
{

    const [report,catalog,evidence]=await Promise.all([getReport(),getCharacterCatalog(),getCampaignEvidence()]);
    if (!report) return <main><Nav/><div className="empty">Account data unavailable. Run <code>npm run refresh</code>.</div></main>;
    const plan=await getCampaignPlan(report,catalog);
    const recommendations=plan.flatMap(campaign=>campaign.recommendations).sort((a,b)=>a.campaign.localeCompare(b.campaign)||b.recommendationPriority-a.recommendationPriority);
    const sections = plan.map(({name,campaign,progress,finalBattle,characters}) => {
            const progressLabel = <>{progress?.highestCompletedBattle ?? "Unknown"}<strong> of {finalBattle ?? "?"} missions cleared</strong></>;
            return {name, finalBattle, content:<CampaignSection defaultOpen key={name} status={campaign.status} name={name} progressLabel={progressLabel} finalBattle={finalBattle}>
                <ThreeStarProgress campaign={name} finalBattle={finalBattle}/>
                <div className="tableWrap"><table><thead><tr><th>Character</th><th>Rank</th><th>Elite target</th><th>Abilities</th><th>Role</th></tr></thead>
                    <tbody>{characters.map(({character,unit,target}) =>
                    {

                        const rankMet = Boolean(unit && campaignRankGap(unit.rank,target?.rank)===0);
                        return <tr key={character.id}>
                            <td><CharacterName name={character.name} id={character.id}/></td>
                            <td><strong>{unit ? <RankBadge rank={unit.rank}/> : "Not in account roster"}</strong></td>
                            <td><strong>{rankMet ? "Target met" : target?.rank ? <RankBadge rank={target.rank}/> : "RESEARCHING"}</strong>{!rankMet && target?.rank ? <small>{target.confidence ?? "Unknown"} confidence · {unit ? `${campaignRankGap(unit.rank, target.rank) ?? "?"} rank step(s) remaining` : "current rank unavailable"}</small> : null}</td>
                            <td><strong>A {formatAbilityTarget(unit?.abilities[0]?.level,target?.active)}</strong><small>P {formatAbilityTarget(unit?.abilities[1]?.level,target?.passive)}</small></td>
                            <td><strong>{target?.role ?? "Unreviewed"}</strong><ReferenceDetails label="Target details"><p>{target?.note ?? "Campaign-specific Elite 3★ research pending."}</p>{target?.evidence?.length ? <small>Evidence: {target.evidence.map((id, index) => { const source = evidence.sources[id]; return source ? <span key={id}>{index ? " · " : ""}<a href={source.url} target="_blank" rel="noreferrer">{source.title}</a></span> : null; })}</small> : null}</ReferenceDetails></td>
                        </tr>;

                    })}</tbody>
                </table></div>
            </CampaignSection>};

        });
    const eventSections = eventTracks.map(({event, name, required, finalBattle, rank, rarity, ability}) => ({
        event, name, finalBattle,
        content: <>
            <p>Final cap · {rarity} · {rank} · {ability}/{ability}</p>
            <div className="tableWrap"><table>
                <thead><tr><th>Required character</th><th>Rank</th><th>Active → goal</th><th>Passive → goal</th></tr></thead>
                <tbody>{required.map(characterName => {
                    const character = catalog.characters.find(row => row.name === characterName);
                    const unit = report.roster.find(row => row.id === character?.id);
                    return <tr key={characterName}>
                        <td><CharacterName name={characterName} id={character?.id}/></td>
                        <td>{unit ? <RankBadge rank={unit.rank}/> : character ? "Not owned" : "Unknown"}</td>
                        <td>{formatAbilityTarget(unit?.abilities[0]?.level, ability)}</td>
                        <td>{formatAbilityTarget(unit?.abilities[1]?.level, ability)}</td>
                    </tr>;
                })}</tbody>
            </table></div>
        </>,
    }));
    return <main>
        <Nav/>
        <header><div><p className="eyebrow">CAMPAIGNS</p><h1>Elite 3★ Upgrade Planner</h1>
            <p className="sub">Plan Elite upgrades and track Campaign Events. Event goals do not affect priorities.</p>
            {recommendations.length ? <Link className="sourceLink" href="/farming?plan=campaign">Farm materials for these upgrades</Link> : null}
            <ReferenceDetails label="About campaign targets"><p>Targets marked RESEARCHING still need campaign-specific evidence.</p><p>Current ranks do not show which upgrades were used for earlier clears. Campaign history records progress alongside roster changes; it cannot prove which upgrade caused a clear.</p></ReferenceDetails>
        </div></header>
        <CampaignStatusTabs sections={sections} events={eventSections} inProgressContent={recommendations.length ? <CampaignRecommendations key="campaign-recommendations" count={recommendations.length}>{Object.entries(Object.groupBy(recommendations.slice(0, 12), row => row.campaign)).map(([campaignName, rows]) => <CampaignRecommendationGroup key={campaignName} name={campaignName} count={rows?.length??0}><div className="tableWrap"><table><thead><tr><th>Character</th><th>Current</th><th>Target</th><th>Why</th></tr></thead><tbody>{rows?.map(row => <tr key={row.campaign + row.characterId}><td><CharacterName name={row.characterName} id={row.characterId}/></td><td><RankBadge rank={row.currentRank??undefined}/></td><td><RankBadge rank={row.targetRank}/></td><td><strong>{row.reason}</strong></td></tr>)}</tbody></table></div></CampaignRecommendationGroup>)}</CampaignRecommendations> : null}/>

    </main>;

}
