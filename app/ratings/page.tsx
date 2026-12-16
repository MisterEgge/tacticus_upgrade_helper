import ReferenceDetails from "../components/ReferenceDetails";
import Nav from "../components/Nav";
import {getReport} from "../lib/report";
import {getCharacterCatalog} from "../lib/catalog";
import {getUtilityRatings} from "../lib/utilityRatings";
import RatingTable from "./RatingTable";

export default async function Ratings()
{
    const report=await getReport();
    if(!report)return <main><Nav/><div className="empty">Run <code>npm run refresh</code> to load your account.</div></main>;
    const [ratings,catalog]=await Promise.all([getUtilityRatings(report),getCharacterCatalog()]);
    const owned=new Set(report.roster.map(unit=>unit.id));
    const rows=ratings.map((rating,index)=>({...rating,id:catalog.characters[index]!.id,alliance:catalog.characters[index]!.alliance,owned:owned.has(catalog.characters[index]!.id)}));
    return <main><Nav/><header><div><h1>Character Ratings</h1></div><div className="power">{rows.length}<strong> catalog characters</strong><small>{rows.filter(row=>row.owned).length} owned · {rows.filter(row=>row.owned&&row.tier==="Low priority").length} low priority for this roster</small></div></header>
        <section className="panel detailPanel"><ReferenceDetails label="Rating criteria"><p>Core reflects your main Raid team or a high community or account priority. Strong adds other Raid cores. Useful covers LRE priorities, required campaign characters and selected helpers. Situational covers War options, Raid flex and specialist roles. Save resources on low-priority characters unless a specific event needs them.</p><p>Check current LRE track eligibility separately. Community scores cover 30 characters.</p></ReferenceDetails><RatingTable rows={rows}/></section>
    </main>;
}
