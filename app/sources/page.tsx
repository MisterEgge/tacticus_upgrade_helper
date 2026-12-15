import ReferenceDetails from "../components/ReferenceDetails";
import Nav from "../components/Nav";
import ShopBrowser from "./ShopBrowser";
import { getShopCatalog } from "../lib/shops";
import { getReport } from "../lib/report";
import { getCharacterCatalog } from "../lib/catalog";
import resourceIcons from "../../data/game/resource-icons.json";

export default async function Sources({ searchParams }: { searchParams: Promise<{ item?: string }> })
{

    const [catalog, report, characters, query] = await Promise.all([getShopCatalog(), getReport(), getCharacterCatalog(), searchParams]);
    if (!catalog) return <main><Nav/><h1>Shops &amp; Sources</h1><div className="empty">Shop catalog unavailable. Run <code>npm run sync:shops</code>.</div></main>;
    const labels = Object.fromEntries(Object.entries(resourceIcons.icons).map(([id, icon]) => [id, icon.name]));
    for (const [id, item] of Object.entries(catalog.equipment)) labels[id] = `${item.name} (${item.rarity})`;
    for (const character of characters.characters)
    {

        labels[`shards_${character.id}`] = `${character.name} shards`;
        labels[`mythicShards_${character.id}`] = `${character.name} mythic shards`;

    }
    return <main><Nav/><header><div><p className="eyebrow">ACQUISITION</p><h1>Shops &amp; Sources</h1>
        <p className="sub">Shop catalogs, weekday rotations, prices and refresh rules. Scheduled offers are possibilities; actual stock must be checked in-game.</p>
        <ReferenceDetails label="Catalog coverage"><p>Community data reviewed {catalog.reviewedAt.slice(0, 10)}. Account power level: {report?.source.powerLevel ?? "unknown"}. Shop access and live offers are unknown in the player API.</p></ReferenceDetails>
    </div></header>
        <ShopBrowser key={`${report?.source.player ?? "unassigned"}:${query.item ?? ""}`} catalog={catalog} labels={labels} initialItem={query.item ?? ""} powerLevel={report?.source.powerLevel ?? null} accountKey={report?.source.player ?? "unassigned"}/></main>;

}
