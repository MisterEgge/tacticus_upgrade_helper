import { eventGuidance, eventTracks } from "../../src/domain/campaignEvents";
import RankBadge from "../components/RankBadge";
import Nav from "../components/Nav";
import ReferenceDetails from "../components/ReferenceDetails";
import CharacterName from "../components/CharacterName";
import {campaignThreeStarComplete} from "../../src/domain/campaigns";
import CampaignSection, {CampaignClears,CampaignFooter} from "./CampaignSection";
import { getReport } from "../lib/report";
import { getCampaignEvidence, getCharacterCatalog } from "../lib/catalog";
import RequiredCharacters, {CampaignCards} from "./RequiredCharacters";
import {getCampaignPlan} from "../lib/campaignPlan";
import ViewTabs from "../components/ViewTabs";


function sharedFaction(roster: {faction: string | undefined}[]) {
    const faction = roster[0]?.faction;
    return roster.every(member => member.faction === faction) ? faction : undefined;
}

export default async function Campaigns()
{

    const [report,catalog,evidence]=await Promise.all([getReport(),getCharacterCatalog(),getCampaignEvidence()]);
    if (!report) return <main><Nav/><div className="empty">Account data unavailable. Run <code>npm run refresh</code>.</div></main>;
    const completion = (title:string,confirmed=false) => ({title,confirmed,saved:report.manualClears?.includes(title) ?? false});
    const {plan,shards}=await getCampaignPlan(report,catalog);
    const tabs = plan.map(({name, regular, regularFinal, goals, progress, finalBattle, characters, basePriorities, elitePriorities}) => {
        const priorities = (recommendations: typeof basePriorities) => recommendations.length ? <details className="campaignPriorities">
            <summary>Upgrade priorities · {recommendations.length}</summary>
            <ol>{recommendations.map(row => <li key={row.characterId}>
                <CharacterName name={row.characterName} id={row.characterId}/>
                <span>{row.currentRank != null && <RankBadge rank={row.currentRank}/>} → <RankBadge rank={row.targetRank}/></span>
                <span>{row.reason}</span>
            </li>)}</ol>
        </details> : null;
        const roster = characters.map(({character,unit,guide,target}) => ({
            name: character.name, faction: character.faction, id: character.id, unit, role: guide?.role, guide, target
        }));
        const normal=completion(name,campaignThreeStarComplete(regular?.highestConfirmedThreeStarBattle,regularFinal));
        const elite=completion(name+" Elite",campaignThreeStarComplete(progress?.highestConfirmedThreeStarBattle,finalBattle));
        return {label: name, footer:<CampaignFooter first={normal} second={elite}/>, required:<CampaignCards title="Required Characters" members={roster}/>, faction:sharedFaction(roster), group: name.endsWith(" Mirror") ? "mirror" : "standard", content: <>
            <CampaignSection mode="Regular" name={name} priorities={priorities(basePriorities)} finalBattle={regularFinal}
                cookie={report.clearCookie!} clear={normal}>
                <RequiredCharacters members={roster.map(row => ({
                    ...row, rank: goals?.ranks[row.name], active: row.guide?.active, passive: row.guide?.passive
                }))}/>
                {goals && <ReferenceDetails label="How we chose these 3★ goals">
                    <p>{goals.note}</p>
                    <a href={goals.guide} target="_blank" rel="noreferrer">Terminus Maximus guide</a>
                    {goals.reports.map((url, i) => <span key={url}> · <a href={url} target="_blank" rel="noreferrer">Community discussion {i + 1}</a></span>)}
                </ReferenceDetails>}
            </CampaignSection>
            <CampaignSection mode="Elite" name={name} finalBattle={finalBattle}
                priorities={priorities(elitePriorities)} cookie={report.clearCookie!} clear={elite}>
                <RequiredCharacters members={roster.map(row => ({
                    ...row, rank: row.target?.rank,
                    active: row.target?.active ?? row.guide?.eliteActive,
                    passive: row.target?.passive ?? row.guide?.elitePassive
                }))}/>
                <ReferenceDetails label="How we chose these 3★ goals">
                    {goals && <p><a href={goals.guide} target="_blank" rel="noreferrer">Campaign guide</a> for build order and supplementary ability goals.</p>}
                    {roster.map(({name,target}) => <p key={name}>
                        <strong>{name}</strong> · {target?.role} · {target?.confidence ?? "Unknown"} confidence
                        <br/>{target?.note ?? "Under review"}
                        {target?.evidence?.map(id => {
                            const source = evidence.sources[id];
                            return source && <small key={id}><a href={source.url} target="_blank" rel="noreferrer">{source.title}</a></small>;
                        })}
                    </p>)}
                </ReferenceDetails>
            </CampaignSection>
        </>};
    });
    for (const [event, tracks] of Object.entries(Object.groupBy(eventTracks, track => track.event))) {
        if (!tracks?.[0]) continue;
        const roster = tracks[0].required.map((name,index) => {
            const character = catalog.characters.find(row => row.name === name);
            const unit = report.roster.find(row => row.id === character?.id);
            const role = eventGuidance[event]?.roles[name];
            return {name,faction:character?.faction,id:character?.id,unit,role:index === 0 ? `Build first · ${role}` : role};
        });
        const clears=tracks.map(track=>completion(track.name));
        tabs.push({label:event, footer:<CampaignFooter event first={clears[0]!} second={clears[1]!}/>, required:<CampaignCards title="Required Characters" members={roster}/>, faction:sharedFaction(roster), group:"event", content:<>
            {tracks.map(({name,mode,rank,rarity,ability},index) => <CampaignSection key={name} name={name} mode={mode} cookie={report.clearCookie!} clear={clears[index]!}>
                <RequiredCharacters event members={roster.map(row => ({...row,rank,active:ability,passive:ability}))}/>
                <ReferenceDetails label={`${rarity} cap · ${rank} · ${ability}/${ability}`}>
                    <p>Caps are ceilings. You may earn Gold at lower levels.</p>
                    <a href={`https://www.terminusmaximus.com/campaign-event/${eventGuidance[event]?.guide}/`} target="_blank" rel="noreferrer">Campaign Event guide</a>
                </ReferenceDetails>
            </CampaignSection>)}
        </>});
    }
    const charactersById = new Map(catalog.characters.map(character=>[character.id,character]));
    const campaigns = tabs.map(({required,content,...tab}) => {
        const characters = [...(shards.get(tab.label) ?? [])].flatMap(id=>charactersById.get(id) ?? []);
        return {...tab,content:<div className="campaignPlanGrid">
            {required}
            <CampaignCards title="Available Shards" members={characters}/>
            {content}
        </div>};
    });
    return <main>
        <Nav/>
        <header><div><h1>Campaign Planner</h1>
            <ReferenceDetails label="About campaign goals"><p>Fully Cleared means 3★ on every campaign mission or Gold on every event mission, including challenges.</p><p>Ability icons show the current level and, when available, the goal after the slash. Gold marks active abilities and blue marks passives.</p><p>3★ rank goals combine campaign guides and player reports. You may clear earlier depending on abilities, gear, positioning and teammates. Elite has separate targets. Event caps do not affect priorities.</p></ReferenceDetails>
        </div></header>
        {tabs[0] && <div className="campaignTabs"><CampaignClears key={report.clearCookie}><ViewTabs paired label="Campaigns" defaultTab={tabs[0].label} tabs={campaigns}/></CampaignClears></div>}
    </main>;
}
