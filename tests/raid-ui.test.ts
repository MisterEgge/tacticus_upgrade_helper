import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { JSDOM } from "jsdom";
import { AppRouterContext, type AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime.js";
import GuildRaidPlanner from "../app/guild-raid/GuildRaidPlanner";
import meta from "../config/raid_boss_meta.json";
import { raidCandidates } from "../src/domain/raidLineup";
import { RAID_MACHINES } from "../src/domain/raidMachine";
import { defaultRaidSelection, resolveRaidSelection, type RaidTeams } from "../src/domain/raidSelection";
import type { RosterUnit } from "../app/lib/report";

test("boss selection, manual overrides, roadmap links and saving use the same owned lineup", async suite => {
    const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/" });
    const descriptors = new Map<string, PropertyDescriptor | undefined>();
    for (const key of ["window", "self", "document", "navigator", "HTMLElement", "Node", "Event", "MutationObserver"]) {
        descriptors.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
        Object.defineProperty(globalThis, key, { configurable: true, value: dom.window[key as keyof typeof dom.window] });
    }
    const { render, fireEvent, cleanup, within, waitFor, act } = await import("@testing-library/react");
    const oldFetch = globalThis.fetch;
    suite.after(async () => {
        // Unmount work must settle while its browser globals still exist.
        await act(async () => { cleanup(); });
        globalThis.fetch = oldFetch;
        dom.window.close();
        for (const [key, descriptor] of descriptors) {
            if (descriptor) Object.defineProperty(globalThis, key, descriptor);
            else Reflect.deleteProperty(globalThis, key);
        }
    });
    const bosses = meta.bosses as RaidTeams;
    const names = new Set(Object.values(bosses).flatMap(teams => Object.values(teams).flatMap(team => raidCandidates(team))));
    const owned = new Set(["Kariyan", "Laviscus", "Trajann", "Gulgortz", "Aesoth", "Atlacoya", "Helbrecht", "Vitruvius", "Kharn", "Dante", "Ragnar", "Actus", "Exitor-Rho", "Tan Gi'da", "Anuphet", "Aleph-Null", "Ammuk", "Biovore", "Plagueburst Crawler", "Reanimator", "Galatian"]);
    const roster: RosterUnit[] = [...owned].map(name => ({ id: RAID_MACHINES.find(machine => machine.name === name)?.id ?? `synthetic-${name}`, name, rank: ["Kariyan", "Laviscus", "Trajann"].includes(name) ? 12 : 0,
        faction: "Synthetic", grandAlliance: "Imperial", rarity: "Legendary", xpLevel: 36, progressionIndex: 0, shards: 0, mythicShards: 0,
        abilities: [{ id: "active", level: ["Kariyan", "Laviscus", "Trajann"].includes(name) ? 36 : 1 }, { id: "passive", level: 36 }], items: [] }));
    const byName = new Map(roster.map(unit => [unit.name, unit]));
    const member = (name: string) => ({ name, id: `synthetic-${name}`, owned: owned.has(name), rank: byName.get(name)?.rank ?? null,
        rarity: "Legendary", xpLevel: 36, activeLevel: byName.get(name)?.abilities[0]?.level ?? null, passiveLevel: 36,
        activeTarget: "35", passiveTarget: "26", activeBasis: "Editorial planning target", passiveBasis: "Editorial planning target" });
    const teams = Object.fromEntries(Object.entries(bosses).map(([boss, teams]) => [boss,
        Object.fromEntries(Object.entries(teams).map(([name, team]) => [name, { ...team, members: raidCandidates(team).map(member) }]))]));
    assert.ok(names.has("Atlacoya"));
    let refreshed = 0;
    const router: AppRouterInstance = { bfcacheId: "synthetic", back() {}, forward() {}, push() {}, replace() {}, prefetch() {}, refresh() { refreshed++; } };
    const view = render(createElement(AppRouterContext.Provider, { value: router }, createElement(GuildRaidPlanner,
        { teams, source: meta._meta, roster, mainSelection: defaultRaidSelection(bosses, owned) })));
    const show = (name:string) => fireEvent.click(within(view.getByRole("tablist",{name:"Guild Raid views"})).getByRole("tab",{name}));
    const mainTabs=within(view.getByRole("tablist",{name:"Guild Raid views"}));
    assert.equal(mainTabs.getByRole("tab",{name:"Battle guide"}).getAttribute("aria-selected"),"true");
    fireEvent.keyDown(mainTabs.getByRole("tab",{name:"Battle guide"}),{key:"End"});
    assert.equal(mainTabs.getByRole("tab",{name:"Upgrades"}).getAttribute("aria-selected"),"true");
    assert.equal(dom.window.document.activeElement,mainTabs.getByRole("tab",{name:"Upgrades"}));
    assert.equal(view.queryByRole("region",{name:"Guild Raid upgrade coverage"}),null);
    assert.ok(view.getByRole("heading",{name:/Do next/}));
    fireEvent.keyDown(mainTabs.getByRole("tab",{name:"Upgrades"}),{key:"Home"});
    assert.equal(mainTabs.getByRole("tab",{name:"Team"}).getAttribute("aria-selected"),"true");
    const upgradeTable = () => {show("Upgrades");const toggle=view.getByRole("button",{name:"Character ability targets"});if(toggle.getAttribute("aria-expanded")==="false")fireEvent.click(toggle);return within(view.getByRole("table",{name:"Raid ability targets"}));};
    show("Side bosses");
    fireEvent.change(view.getByLabelText("Raid boss"), { target: { value: "Screamer-Killer" } });
    let sideGuide=within(view.getByRole("region",{name:"Screamer-Killer side bosses"}));
    assert.equal(sideGuide.getAllByRole("article").length,2);
    assert.ok(sideGuide.getByRole("article",{name:"Neurothrope"}));
    fireEvent.change(view.getByLabelText("Raid boss"), { target: { value: "Rogal Dorn" } });
    sideGuide=within(view.getByRole("region",{name:"Rogal Dorn side bosses"}));
    assert.ok(sideGuide.getByRole("article",{name:"Sibyll Devine"}));
    assert.equal(sideGuide.queryByRole("article",{name:"Neurothrope"})===null,true);
    show("Team");
    const now = () => {show("Upgrades");return within(view.container.querySelector(".roadmapNow") as HTMLElement);};

    fireEvent.change(view.getByLabelText("Raid boss"), { target: { value: "Tervigon" } });
    assert.equal((view.getByLabelText("Character slot 5") as HTMLSelectElement).value, "Atlacoya");
    assert.equal(view.getAllByLabelText(/Character slot/).length, 5);
    assert.equal((view.getByLabelText("Machine of War") as HTMLSelectElement).value, "Galatian");
    assert.equal(within(view.getByLabelText("Team Comp")).getByRole("option",{name:"Lavistodes · Meta"}).getAttribute("value"),"Lavistodes");
    assert.equal(upgradeTable().getAllByRole("row").length, 6);
    fireEvent.click(view.getByRole("button",{name:"Rarity upgrades"}));
    const rarityTable=within(view.getByRole("table",{name:"Raid rarity priority"}));
    assert.equal(rarityTable.getAllByRole("row").length,6);
    assert.ok(rarityTable.getByText("Atlacoya"));
    assert.equal(rarityTable.queryByText("Aesoth"),null);
    assert.equal(rarityTable.queryByText("Biovore"),null);
    assert.ok(upgradeTable().getByText("Atlacoya"));
    assert.equal(upgradeTable().queryByText("Aesoth"), null);
    assert.match(now().getByText("Atlacoya").parentElement!.textContent!, /1\/35/);
    assert.equal(now().queryByRole("link", {name:/Plan rank materials/}), null);

    const guide = () => {show("Battle guide");return within(view.getByRole("region", { name: "Raid battle guide" }));};
    fireEvent.change(view.getByLabelText("Raid boss"), { target: { value: "Rogal Dorn" } });
    assert.deepEqual(view.getAllByLabelText(/Character slot/).map(select => (select as HTMLSelectElement).value), ["Kariyan", "Laviscus", "Trajann", "Gulgortz", "Vitruvius"]);
    assert.equal((view.getByLabelText("Machine of War") as HTMLSelectElement).value, "Biovore");
    assert.match(guide().getByRole("region", { name: "Turn 1 actions" }).textContent!, /Gunners lane before moving/);
    assert.ok(upgradeTable().getByText("Vitruvius"));
    fireEvent.change(view.getByLabelText("Team Comp"), { target: { value: "Ad-Mech" } });
    const replays = within(view.getByRole("navigation",{name:"Raid replays"}));
    const query = (name:RegExp) => new URL(replays.getByRole("link",{name}).getAttribute("href")!).searchParams.get("search_query")!;
    assert.ok(query(/Search YouTube · Ad-Mech/).endsWith((view.getByLabelText("Raid boss") as HTMLSelectElement).value+" Ad-Mech"));
    assert.equal(view.queryByRole("option", { name: /^Trajann/ }), null);
    fireEvent.click(guide().getByRole("button",{name:/Pound Them to Dust/}));
    assert.ok(guide().getByText(/overlapping Gunners/));
    assert.match(guide().getByText(/Below 60% pierce/).textContent!, /Rear-arc/);
    fireEvent.change(view.getByLabelText("Raid boss"), { target: { value: "Tervigon" } });
    fireEvent.click(guide().getByRole("button", { name: "Show turn 3" }));
    assert.match(guide().getByRole("region", { name: "Turn 3 actions" }).querySelector("ol li")!.textContent!, /^Kariyan.*Martial Inspiration/);
    fireEvent.change(guide().getByLabelText("Kariyan active rotation"), { target: { value: "2" } });
    fireEvent.click(guide().getByRole("button", { name: "Show turn 2" }));
    assert.match(guide().getByRole("region", { name: "Turn 2 actions" }).querySelector("ol li")!.textContent!, /Martial Inspiration/);
    fireEvent.click(guide().getByRole("tab", { name: "Positioning" }));
    assert.ok(guide().getByRole("region",{name:"Positioning guidance"}));
    assert.ok(guide().getByRole("button",{name:/Catalyst active/}));
    assert.equal(guide().queryByText(/overlapping Gunners/),null);
    assert.equal(guide().queryByRole("region",{name:"Turn 2 actions"}),null);
    show("Team");
    show("Battle guide");
    assert.equal(guide().getByRole("tab",{name:"Positioning"}).getAttribute("aria-selected"),"true");
    fireEvent.click(guide().getByRole("tab",{name:"Turn order"}));
    assert.equal(guide().getByRole("button", { name: "Show turn 2" }).getAttribute("aria-pressed"), "true");
    assert.equal((guide().getByLabelText("Kariyan active rotation") as HTMLSelectElement).value, "2");

    fireEvent.change(view.getByLabelText("Character slot 5"), { target: { value: "Helbrecht" } });
    assert.equal(guide().getByRole("button", { name: "Show turn 1" }).getAttribute("aria-pressed"), "true");
    assert.equal((guide().getByLabelText("Kariyan active rotation") as HTMLSelectElement).value, "3");
    assert.equal(guide().queryByText(/^Atlacoya$/), null);
    assert.equal((view.getByRole("button",{name:"Set as main Raid team"}) as HTMLButtonElement).disabled,false);
    assert.equal(now().queryByText("Atlacoya"), null);
    assert.ok(now().getByText("Helbrecht"));
    let saved: unknown;
    globalThis.fetch = async (_input, init) => { saved = JSON.parse(String(init?.body)); return new Response('{"ok":true}', { status: 200 }); };
    fireEvent.click(view.getByRole("button", { name: "Set as main Raid team" }));
    await waitFor(() => assert.equal((view.getByRole("button", { name: "Main team saved" }) as HTMLButtonElement).disabled, true));
    assert.deepEqual(saved, { boss: "Tervigon", teamName: "Lavistodes", flex: ["Helbrecht"], lineup: ["Gulgortz", "Kariyan", "Laviscus", "Trajann", "Helbrecht"], autoFlex: false, machine: "Galatian", autoMachine: true });
    assert.equal(refreshed, 1);
    show("Team");
    fireEvent.click(view.getByRole("button", { name: "Use recommended owned team" }));
    assert.equal((view.getByLabelText("Character slot 5") as HTMLSelectElement).value, "Atlacoya");
    assert.equal((view.getByRole("button",{name:"Use recommended owned team"}) as HTMLButtonElement).disabled,true);

    fireEvent.change(view.getByLabelText("Raid boss"), { target: { value: "Hive Tyrant" } });
    const tyrantGuide=guide();
    assert.match(tyrantGuide.getByRole("region",{name:"Machine of War tactics"}).textContent!,/Galatian.*melee hex/);
    fireEvent.click(view.getByRole("button",{name:"Edit team"}));
    assert.equal(dom.window.document.activeElement,view.getByLabelText("Character slot 4"));
    const preferred=within(view.getByRole("region",{name:"Recommended team"}));
    assert.match(preferred.getByText(/Atlacoya/).textContent!,/Atlacoya/);
    fireEvent.change(view.getByLabelText("Character slot 5"), {target:{value:"Kharn"}});
    assert.equal((view.getByLabelText("Character slot 5") as HTMLSelectElement).value,"Kharn");
    assert.match(preferred.getByText(/Atlacoya/).textContent!,/Atlacoya/);
    assert.match(guide().getByRole("region",{name:"Turn 1 actions"}).textContent!,/Kharn/);
    assert.equal(guide().queryByText("Atlacoya"),null);
    assert.equal(upgradeTable().queryByText("Atlacoya"),null);
    assert.ok(upgradeTable().getByText("Kharn"));

    fireEvent.change(view.getByLabelText("Raid boss"), { target: { value: "Tervigon" } });
    fireEvent.change(view.getByLabelText("Team Comp"), { target: { value: "Big Hit" } });
    assert.equal((view.getByLabelText("Character slot 4") as HTMLSelectElement).value, "Gulgortz");
    assert.equal((view.getByLabelText("Character slot 5") as HTMLSelectElement).value, "Atlacoya");
    assert.equal(upgradeTable().getAllByRole("row").length, 6);
    assert.equal(within(view.getByLabelText("Character slot 5")).queryByRole("option", { name: /^Gulgortz(?: Gulgortz)?$/ }), null);
    show("Team");
    assert.equal((within(view.getByLabelText("Character slot 4")).getByRole("option", { name: "Abaddon · not owned" }) as HTMLOptionElement).disabled, true);

    fireEvent.change(view.getByLabelText("Raid boss"), { target: { value: "Ghazghkull" } });
    assert.match(query(/My five/), /Ghazghkull .*Aesoth Vitruvius/);
    assert.equal(replays.getByRole("link",{name:/Watch UltraBrother/}).getAttribute("href"),"https://www.youtube.com/watch?v=5T67YOUBLPo");
    assert.deepEqual([4, 5].map(slot => (view.getByLabelText(`Character slot ${slot}`) as HTMLSelectElement).value), ["Aesoth", "Vitruvius"]);
    assert.equal(upgradeTable().queryByText("Gulgortz"), null);
    assert.equal(now().queryByText("Gulgortz"), null);
    assert.ok(now().getByText("Aesoth"));
    assert.ok(now().getByText("Vitruvius"));
    fireEvent.change(view.getByLabelText("Raid boss"), { target: { value: "Magnus" } });
    assert.equal(replays.queryByRole("link",{name:/Watch UltraBrother/}),null);
    assert.match(query(/My five/), /Magnus .*Ragnar Helbrecht/);
    assert.deepEqual([4, 5].map(slot => (view.getByLabelText(`Character slot ${slot}`) as HTMLSelectElement).value), ["Ragnar", "Helbrecht"]);
    assert.ok(view.getByRole("button",{name:/Raid team roadmap/}));
    assert.ok(upgradeTable().getByText("Helbrecht"));

    owned.delete("Vitruvius");
    const reducedTeams = Object.fromEntries(Object.entries(bosses).map(([boss, options]) => [boss,
        Object.fromEntries(Object.entries(options).map(([name, team]) => [name, { ...team, members: raidCandidates(team).map(member) }]))]));
    const reducedRoster = roster.filter(unit => unit.name !== "Vitruvius");
    const selection = resolveRaidSelection({ boss: "Riptide", teamName: "Ad-Mech", flex: [], autoFlex: true }, bosses, owned);
    view.rerender(createElement(AppRouterContext.Provider, { value: router }, createElement(GuildRaidPlanner,
        { key: "missing-core", teams: reducedTeams, source: meta._meta, roster: reducedRoster, mainSelection: selection })));
    assert.equal(upgradeTable().getAllByRole("row").length, 6);
    assert.ok(upgradeTable().getByText("Anuphet"));
    assert.ok(upgradeTable().getByText("Gulgortz"));
    assert.equal(upgradeTable().queryByText("Trajann"), null);
    assert.equal(view.queryByRole("option", { name: /^Trajann/ }), null);
    assert.ok(now().getByText("Anuphet"));
    assert.equal(now().queryByRole("link", {name:/Plan rank materials/}), null);
    assert.equal((view.getByLabelText("Machine of War") as HTMLSelectElement).value, "Reanimator");
    assert.match(guide().getByRole("region",{name:"Machine of War tactics"}).textContent!,/Reanimator.*marked summons/);
    assert.ok(guide().getByRole("region",{name:"Positioning guidance"}));
    const cues=within(guide().getByRole("region",{name:"Boss attack cues"}));
    assert.match(cues.getByText(/Riptide jumps/).textContent!,/landing edge/);
    fireEvent.click(cues.getByRole("button",{name:/Nova Charge/}));
    assert.ok(cues.getByText(/scattered marks too/));
    fireEvent.click(cues.getByRole("button",{name:/Nova Shield/}));
    assert.ok(cues.getByText(/20% block/));
    assert.ok(guide().getByRole("link",{name:"Open map gallery"}));
    fireEvent.click(guide().getByRole("tab",{name:"Turn order"}));
    assert.match(guide().getByRole("status").textContent!, /this archetype still need research/);
    assert.equal(guide().queryByRole("group", { name: "Battle turn" }), null);
    fireEvent.change(view.getByLabelText("Machine of War"), { target: { value: "Galatian" } });
    fireEvent.click(view.getByRole("button", { name: "Set as main Raid team" }));
    await waitFor(() => assert.equal((saved as { machine: string }).machine, "Galatian"));
    assert.equal((saved as { autoMachine: boolean }).autoMachine, false);
    assert.equal((saved as { lineup: string[] }).lineup.length, 5);
    assert.match(guide().getByRole("region",{name:"Machine of War tactics"}).textContent!,/Galatian.*melee hex/);
    assert.equal((view.getByLabelText("Machine of War") as HTMLSelectElement).value, "Galatian");
});
