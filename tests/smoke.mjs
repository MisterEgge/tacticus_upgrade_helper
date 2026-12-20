// Production HTTP smoke test. Fixtures live only in a temporary directory;
// never overwrite the user's player export, report, or history.
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, symlink, copyFile, writeFile, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { JSDOM } from 'jsdom';

const root = process.cwd();
const cwd = await mkdtemp(path.join(tmpdir(), 'tacticus-http-test-'));
let server;
let accountPriorityCookie;
try
{

    for (const name of ['.next', 'node_modules', 'public', 'data', 'config']) await symlink(path.join(root, name), path.join(cwd, name), process.platform === 'win32' ? 'junction' : 'dir');
    await copyFile(path.join(root, 'next.config.ts'), path.join(cwd, 'next.config.ts'));
    await writeFile(path.join(cwd, 'package.json'), '{"type":"module"}');
    await mkdir(path.join(cwd, 'output'));
    server = spawn(process.execPath, [path.join(root, 'node_modules/next/dist/bin/next'), 'start', cwd, '--hostname', '127.0.0.1', '--port', '3197'], { cwd, env: { ...process.env, TACTICUS_AUTO_SYNC: 'false' }, stdio: ['ignore', 'pipe', 'pipe'] });
    let logs = '';
    await new Promise((resolve, reject) =>
    {

        const timeout = setTimeout(() => reject(new Error('Server startup timed out: ' + logs)), 20000);
        const read = chunk =>
        {

            logs += chunk;
            if (logs.includes('Ready in')) { clearTimeout(timeout); resolve(); }

        };
        server.stdout.on('data', read);
        server.stderr.on('data', read);
        server.once('exit', code => { clearTimeout(timeout); reject(new Error(`Server exited ${code}: ${logs}`)); });

    });
    const get = async (route, raw = false) =>
    {

        const response = await fetch('http://127.0.0.1:3197' + route,accountPriorityCookie?{headers:{Cookie:accountPriorityCookie}}:{});
        assert.equal(response.status, 200, route);
        const html = (await response.text()).replace(/<!--.*?-->/gs, "");
        assert.doesNotMatch(html,/href=["']\/(?:sources|shops)(?:[?#"'])/,route);
        assert.doesNotMatch(html,/check (?:badges and )?coins|check upgrade costs before honoring/i,route);
        if (raw || !response.headers.get("content-type")?.includes("text/html")) return html;
        // Cost assertions concern visible names and numbers. Image coverage is
        // checked against the raw response separately, independent of wrappers.
        const dom = new JSDOM(html);
        dom.window.document.querySelectorAll('.resourceName').forEach(node => node.replaceWith(dom.window.document.createTextNode(node.textContent)));
        // Compare player-facing meanings consistently for both image and text badges.
        dom.window.document.querySelectorAll('.gameBadge').forEach(node => node.replaceWith(dom.window.document.createTextNode(node.getAttribute('aria-label') ?? node.getAttribute('title') ?? node.textContent)));
        const result = dom.window.document.documentElement.outerHTML;
        dom.window.close();
        return result;

    };
    const initialSync = JSON.parse(await get('/api/sync'));
    const prioritiesPage = await get('/priorities');
    assert.match(prioritiesPage,/Invest in this order/);
    assert.match(prioritiesPage,/Set priorities/);
    const postPriorities = (value, origin='http://127.0.0.1:3197') => fetch('http://127.0.0.1:3197/api/priorities', {method:'POST', headers:{'Content-Type':'application/json',Origin:origin}, body:JSON.stringify(value)});
    assert.equal((await postPriorities({version:1,modes:['raid','raid'],characters:[]})).status,400);
    assert.equal((await postPriorities({version:1,modes:['raid'],characters:['not-owned']})).status,400);
    assert.equal((await postPriorities({version:1,modes:['raid'],characters:[]},'https://another-site.example')).status,403);
    const savedPriorities = await postPriorities({version:1,modes:['raid','war'],characters:[]});
    assert.equal(savedPriorities.status,200);
    const priorityCookie=savedPriorities.headers.get('set-cookie').split(';')[0];
    const pinTestCharacters=async (characters,modes=['campaign','raid','war'])=>{
        const saved=await postPriorities({version:1,modes,characters});
        assert.equal(saved.status,200);
        accountPriorityCookie=saved.headers.get('set-cookie').split(';')[0];
    };
    const savedPriorityPage=(await (await fetch('http://127.0.0.1:3197/priorities',{headers:{Cookie:priorityCookie}})).text()).replace(/<!--.*?-->/gs,'');
    assert.match(savedPriorityPage,/Update priorities/);
    assert.match(savedPriorityPage,/Include Unfinished campaigns/);
    assert.equal(initialSync.automatic, false);
    assert.equal(initialSync.running, false);
    assert.equal(initialSync.lastSynced, null);
    assert.equal(initialSync.timezone, 'America/Chicago');
    assert.match(await get('/campaigns'), /Account data unavailable/);
    assert.match(await get('/abilities'), /npm run refresh/);
    assert.match(await get('/orbs'), /npm run refresh/);
    assert.match(await get('/onslaught'), /npm run refresh/);
    assert.match(await get('/upgrades'), /Run <code>npm run refresh<\/code> to load your roster/);
    const report = {
        generatedAt: '2026-09-01T12:00:00.000Z',
        source: { player: 'SYNTHETIC TEST FIXTURE', powerLevel: 52 },
        summary: { units: 1, charactersWithAbilitiesBelow17: 0, individualAbilityUpgradesTo17: 0, legendaryUnderTierSlots: 0 },
        roster: [{ id: 'necroSpyder', name: 'Aleph-Null', faction: 'Necrons', grandAlliance: 'Xenos', rank: 0, upgrades: [0], rarity: 'Common', progressionIndex: 0, xpLevel: 1, shards: 0, mythicShards: 0, abilities: [{ id: 'a', level: 1 }, { id: 'p', level: 1 }], items: [] }],
        abilityQueue: [], unequippedInventory: [], upgradeInventory: [],
        equipmentAllocation: { equipNow: [], buyWatch: [], compatibilityUnknown: [] },
        campaignProgress: [{ id: 'synthetic', name: 'Indomitus', type: 'EliteMirror', highestUnlockedBattle: 39, highestCompletedBattle: 38, battles: [{ battleIndex: 38 }] }]
    };
    report.roster.push({ ...report.roster[0], id: 'test-machine-outside-character-catalog', name: 'Synthetic excluded unit' });
    const reportPath = path.join(cwd, 'output/upgrade-report.json');
    await writeFile(reportPath, JSON.stringify(report));
    const machineDetail=await get('/characters/test-machine-outside-character-catalog');
    assert.match(machineDetail,/Character planning unavailable · unit type needs verification/);
    assert.doesNotMatch(machineDetail,/Next level \d+ eligible|provisional baseline|Next level cost/);
    const unknownBadges=new JSDOM(await get('/abilities'));
    const unknownBadgeRow=[...unknownBadges.window.document.querySelectorAll('[aria-label="Xenos badge totals"] tbody tr')].find(row=>row.cells[0].textContent==='Uncommon');
    assert.match(unknownBadgeRow.textContent,/UncommonSync account/);
    unknownBadges.window.close();
    assert.match(await get('/orbs'), /Orb inventory unavailable/);
    report.roster[0].shards = 40;
    report.orbInventory = { Xenos: [{ rarity: 'Uncommon', amount: 7 }] };
    await writeFile(reportPath, JSON.stringify(report));
    assert.equal(JSON.parse(await get('/api/sync')).lastSynced, report.generatedAt);
    const orbs = await get('/orbs');
    assert.match(orbs, /Orb priorities/);
    const orbDom = new JSDOM(orbs);
    const uncommonRow = orbDom.window.document.querySelector('[aria-label="Uncommon orb shopping"] tbody tr');
    assert.deepEqual([...uncommonRow.cells].slice(2).map(cell => cell.textContent), ["7", "10", "3"]);
    assert.ok(uncommonRow.querySelector('a[href="/characters/necroSpyder"]'));
    orbDom.window.close();
    assert.doesNotMatch(orbs, /Synthetic excluded unit/);
    report.roster[0] = { ...report.roster[0], progressionIndex: 8, shards: 50, rarity: 'Rare' };
    report.orbInventory = { Xenos: [{ rarity: 'Epic', amount: 4 }] };
    await writeFile(reportPath, JSON.stringify(report));
    const readyOrbs = await get('/orbs');
    assert.match(readyOrbs, /Shard-ready orb shopping list/);
    const readyDom = new JSDOM(readyOrbs);
    const epicTable = readyDom.window.document.querySelector('[aria-label="Epic orb shopping"]');
    assert.deepEqual([...epicTable.querySelectorAll('th')].map(cell => cell.textContent), ["Alliance", "Characters", "Owned", "Needed", "Short"]);
    assert.deepEqual([...epicTable.querySelector('tbody tr').cells].slice(2).map(cell => cell.textContent), ["4", "10", "6"]);
    assert.ok(epicTable.querySelector('a[href="/characters/necroSpyder"]'));
    assert.equal(epicTable.querySelectorAll('table').length, 0);
    assert.doesNotMatch(epicTable.textContent, /Ascend to Epic|10 Xenos Epic|Shards ready|allocated/);
    readyDom.window.close();
    const honor = await get('/onslaught');
    assert.match(honor, /Onslaught honor priorities/);
    assert.match(honor, /aria-label="Xenos honor priorities".*?Aleph-Null.*?Farm Epic orbs: 6 short/s);
    assert.match(honor, /one regenerates every 16 hours/);
    assert.match(honor, /role="tablist" aria-label="Onslaught alliance"/);
    assert.match(honor, /aria-label="Imperial honor priorities".*?0 recommendations/s);
    assert.match(await get('/onslaught', true), /data-resource-id="onslaughtToken".*?<img/s);
    const forcas = { ...report.roster[0], id: 'darkaCompanion', name: 'Forcas', faction: 'DarkAngels', grandAlliance: 'Imperial', shards: 45 };
    report.roster.push(forcas);
    report.orbInventory.Imperial = [{ rarity: 'Epic', amount: 0 }];
    await writeFile(reportPath, JSON.stringify(report));
    await pinTestCharacters(['darkaCompanion']);
    const shardBlocked = await get('/orbs');
    const blockedDom = new JSDOM(shardBlocked);
    assert.equal(blockedDom.window.document.querySelector('a[href="/characters/darkaCompanion"]'), null);
    blockedDom.window.close();
    const honorForcas = new JSDOM(await get('/onslaught'));
    const imperialHonors = honorForcas.window.document.querySelector('[aria-label="Imperial honor priorities"]');
    assert.ok(imperialHonors.querySelector('a[href="/characters/darkaCompanion"]'));
    assert.ok(imperialHonors.querySelector('[aria-label="Rare · 1 red star"] img[src="/progression/red-star.png"]'));
    assert.match(imperialHonors.textContent, /Rare → Epic.*5 shards short of Epic/s);
    assert.match(imperialHonors.textContent, /45 \/ 50 shards for Epic/);
    assert.doesNotMatch(imperialHonors.textContent, /6 stars/);
    honorForcas.window.close();
    const beforeChaos = report.roster.length;
    report.roster.push(
      { ...report.roster[0], id: 'thousTzaangor', name: 'Yazaghor', faction: 'ThousandSons', grandAlliance: 'Chaos', progressionIndex: 11, shards: 95 },
      { ...report.roster[0], id: 'worldTerminator', name: 'Wrask', faction: 'WorldEaters', grandAlliance: 'Chaos', progressionIndex: 9, shards: 0 },
      { ...report.roster[0], id: 'thousInfernalMaster', name: 'Abraxas', faction: 'ThousandSons', grandAlliance: 'Chaos', progressionIndex: 12, shards: 0 }
    );
    report.orbInventory.Chaos = [{ rarity: 'Legendary', amount: 100 }];
    await writeFile(reportPath, JSON.stringify(report));
    await pinTestCharacters(['darkaCompanion','thousTzaangor','worldTerminator','thousInfernalMaster']);
    const quietChaos = new JSDOM(await get('/onslaught'));
    const chaosHonors = quietChaos.window.document.querySelector('[aria-label="Chaos honor priorities"]');
    assert.equal(chaosHonors.querySelectorAll('tbody tr').length, 3);
    assert.ok(chaosHonors.querySelector('a[href="/characters/thousTzaangor"]'));
    assert.match(chaosHonors.textContent, /Epic → Legendary/);
    assert.match(chaosHonors.textContent, /5 shards short of Legendary/);
    assert.match(chaosHonors.textContent, /Next rarity · 250 shards short of Legendary/);
    assert.match(chaosHonors.textContent, /Optional resource farming/);
    quietChaos.window.close();
    report.roster.length = beforeChaos;
    delete report.orbInventory.Chaos;
    report.roster.push({ ...report.roster[0], id: 'orksRuntherd', name: 'Snotflogga', faction: 'Orks', shards: 0 });
    await writeFile(reportPath, JSON.stringify(report));
    const passiveHonor = new JSDOM(await get('/onslaught'));
    assert.equal(passiveHonor.window.document.querySelector('[aria-label="Xenos honor priorities"] tbody a[href="/characters/orksRuntherd"]'), null);
    assert.match(passiveHonor.window.document.querySelector('main').textContent, /Snotflogga · Salvage Run strongboxes/);
    passiveHonor.window.close();
    report.roster.pop();
    await writeFile(reportPath, JSON.stringify(report));
    const forcasDetail = await get('/characters/darkaCompanion');
    assert.match(forcasDetail, /Collect shards for Epic/);
    assert.match(forcasDetail, /5 regular shards short · 45 \/ 50 owned/);
    assert.doesNotMatch(forcasDetail, /Orb totals and stores/);
    forcas.shards = 50;
    await writeFile(reportPath, JSON.stringify(report));
    const unblocked = new JSDOM(await get('/orbs'));
    const epicGroup = unblocked.window.document.querySelector('[aria-label="Epic orbs"]');
    assert.ok(epicGroup?.querySelector('a[href="/characters/darkaCompanion"]'));
    const imperialRow = epicGroup.querySelector('a[href="/characters/darkaCompanion"]').closest("tr");
    assert.deepEqual([...imperialRow.cells].slice(2).map(cell => cell.textContent), ["0", "10", "10"]);
    unblocked.window.close();
    report.roster.pop();
    delete report.orbInventory.Imperial;
    report.roster[0] = { ...report.roster[0], progressionIndex: 9, shards: 0, rarity: 'Epic' };
    report.orbInventory = { Xenos: [{ rarity: 'Epic', amount: 0 }] };
    await writeFile(reportPath, JSON.stringify(report));
    assert.doesNotMatch(await get('/orbs'), /aria-label="Epic orb shopping"/);
    report.abilityBadges = { Xenos: [{ rarity: 'Uncommon', amount: 7 }] };
    await writeFile(reportPath, JSON.stringify(report));
    const knownBadges=new JSDOM(await get('/abilities'));
    const knownBadgeRow=[...knownBadges.window.document.querySelectorAll('[aria-label="Xenos badge totals"] tbody tr')].find(row=>row.cells[0].textContent==='Uncommon');
    assert.equal(knownBadgeRow.cells[1].textContent,'7');
    knownBadges.window.close();
    const campaigns = await get('/campaigns');
    assert.match(campaigns, /Indomitus Mirror Elite/);
    assert.match(campaigns, /Stone I/);
    assert.doesNotMatch(campaigns,/Saved in this browser|Challenge missions|through mission|missions cleared/i);
    assert.match(campaigns, /Campaign Planner/);
    assert.doesNotMatch(campaigns, /Tyranids Elite|href="\/farming/);
    const campaignPanel=(dom,label)=>dom.window.document.getElementById([...dom.window.document.querySelectorAll('[role="tab"]')].find(tab=>tab.textContent===label).getAttribute('aria-controls'));
    const trioCatalog = JSON.parse(await readFile(path.join(root,'data/character_catalog.json'),'utf8'));
    const campaignCss = await readFile(path.join(root,'app/globals.css'),'utf8');
    const progressPanel=(dom,label)=>campaignPanel(dom,label).querySelector('.campaignPlanGrid');
    const shardBattles=Object.values(JSON.parse(await readFile(path.join(root,'data/game/campaign-battles.json'),'utf8')));
    const campaignTabs=new JSDOM(campaigns);
    const innerTabs = campaignTabs.window.document.querySelector('[aria-label="Campaigns"][role="tablist"]');
    assert.equal(innerTabs.querySelector('[aria-selected="true"]').textContent, 'Indomitus');
    const labels = [...innerTabs.querySelectorAll('[role="tab"]')].map(tab => tab.textContent);
    for (const tab of innerTabs.querySelectorAll('[role="tab"]')) {
        const views = campaignPanel(campaignTabs,tab.textContent);
        assert.equal(views.querySelector('[role=tab]'),null);
        const cards=views.querySelectorAll('.campaignPlanGrid > .campaignCards');
        assert.deepEqual([...cards].map(group=>group.querySelector('h2').textContent),['Required Characters','Available Shards']);
        const list=cards[1];
        assert.equal(cards[0].nextElementSibling,list);
        assert.ok(list.nextElementSibling.matches('.campaignSection'));
        for (const card of views.querySelectorAll('.campaignCards li')) {
            assert.equal(card.querySelector('strong').textContent,card.querySelector('img.portrait').alt);
        }
        const ids = [...list.querySelectorAll('img.portrait')].map(img=>img.getAttribute('src'));
        const sources = ['', ' Elite',' Standard',' Extremis',' Standard Challenge',' Extremis Challenge'].map(suffix=>tab.textContent+suffix);
        const expected = new Set(shardBattles.filter(b=>sources.includes(b.campaign)).flatMap(b=>b.rewards?.potential??[])
            .filter(r=>/^(shards|mythicShards)_/.test(r.id)&&(r.effective_rate??r.chance_numerator)>0).map(r=>r.id.split('_')[1]));
        if (!expected.size && tab.textContent==='Armageddon') {
            for (const name of ['Mataneo','Lucien','Nicodemus','Cezare','Mephiston']) expected.add(trioCatalog.characters.find(c=>c.name===name).id);
        }
        assert.ok(expected.size,tab.textContent);
        assert.deepEqual(new Set(ids),new Set([...expected].map(id=>'/characters/'+id+'.png')),tab.textContent);
        assert.equal(new Set(ids).size,ids.length);
        const panel = progressPanel(campaignTabs, tab.textContent);
        const group = panel.textContent.includes(' · Extremis') ? 'event' : tab.textContent.endsWith(' Mirror') ? 'mirror' : 'standard';
        assert.equal(panel.querySelectorAll(':scope > .campaignSection').length,2,tab.textContent);
        assert.equal(panel.querySelectorAll('input[role="switch"]').length,2);
        assert.equal(panel.querySelectorAll('select').length,0);
        const summary = cards[0];
        const names = [...panel.querySelector('.campaignRoster').querySelectorAll('.characterCell strong')].map(el=>el.textContent);
        const factions = new Set(names.map(name=>trioCatalog.characters.find(c=>c.name===name)?.faction));
        const faction = factions.size === 1 ? [...factions][0] : undefined;
        assert.equal(tab.dataset.faction,faction,tab.textContent);
        if (faction) assert.ok(campaignCss.toLowerCase().includes(`[data-faction="${faction.toLowerCase()}"`),faction);
        assert.deepEqual([...summary.querySelectorAll('img.portrait')].map(img=>img.alt),names);
        assert.equal(summary.querySelectorAll('.campaignRole').length,names.length);
        assert.equal(list.querySelector('.campaignRole'),null);
        assert.equal(panel.querySelectorAll('.campaignSection .campaignRole').length,0);
        assert.doesNotMatch(panel.textContent,/steps? left/i);
        assert.equal(tab.dataset.group, group, tab.textContent);
    }
    assert.equal(labels.length, new Set(labels).size);
    assert.ok(!labels.some(label => ['In progress','Completed','Priorities'].includes(label)));
    const rosters = JSON.parse(await readFile(path.join(root, 'config/campaign_rosters.json'), 'utf8'));
    const goals = JSON.parse(await readFile(path.join(root, 'config/campaign_rank_goals.json'), 'utf8')).campaigns;
    for (const name of Object.keys(rosters.campaigns)) {
        const panel = progressPanel(campaignTabs,name);
        const base = panel.querySelector('.campaignSection');
        assert.match(base.textContent,/3★ Rank Goal/);
        for (const section of panel.querySelectorAll('.campaignSection')) {
            const table = section.querySelector('.campaignRoster');
            assert.equal(table.caption,null);
            assert.deepEqual([...table.querySelectorAll('th')].map(th=>th.textContent),
                ['Character','Current Rank','3★ Rank Goal','Active / Passive']);
            assert.deepEqual([...table.querySelectorAll('.characterCell strong')].map(el=>el.textContent),
                goals[name].buildOrder.map(row=>row.name));
            assert.deepEqual([...panel.querySelectorAll('.campaignRole')].map(el=>el.textContent),
                goals[name].buildOrder.map(row=>row.role));
            assert.equal(table.querySelectorAll('.abilityValue').length,6);
            for (const badge of table.querySelectorAll('.abilityValue')) assert.match(badge.textContent,/\//);
            assert.doesNotMatch(table.textContent,/Goal met|Rank met/i);
            assert.equal(section.querySelectorAll('.abilityIcon.active img').length,3);
            assert.equal(section.querySelectorAll('.abilityIcon.passive img').length,3);
            assert.doesNotMatch(section.textContent,/Target met/);
        }
        assert.equal(base.querySelectorAll('tbody select').length,0);
        for (const row of base.querySelectorAll('tbody tr')) {
            const character = row.querySelector('.characterCell strong').textContent;
            assert.ok(row.cells[2].textContent.includes(goals[name].ranks[character]),character);
        }
        assert.deepEqual([...base.querySelectorAll('details a')].map(a=>a.href),[goals[name].guide,...goals[name].reports]);
        assert.deepEqual([...panel.querySelectorAll('.campaignSectionToggle h2')].map(el=>el.textContent),[name,name+' Elite']);
        assert.doesNotMatch(panel.textContent,/\bRegular\b/);
        assert.equal(panel.textContent.includes('Upgrade priorities'),name==='Indomitus Mirror');
    }
    const armageddon = progressPanel(campaignTabs,'Armageddon');
    for (const label of labels.filter(label => !rosters.campaigns[label])) {
        const tracks = [...progressPanel(campaignTabs,label).querySelectorAll('.campaignRoster')];
        assert.equal(tracks.length,2);
        const team = table => [...table.querySelectorAll('.characterCell strong')].map(el=>el.textContent);
        assert.deepEqual(team(tracks[0]),team(tracks[1]));
        for (const track of tracks) {
            assert.match(progressPanel(campaignTabs,label).querySelector('.campaignRole').textContent,/Build first/);
            assert.equal(track.querySelectorAll('td[data-label="Rank Cap"]').length,3);
        }
    }
    const zapRows = panel => [...panel.querySelectorAll('tbody tr')].filter(row=>row.textContent.includes('Zapspitta'));
    assert.equal(zapRows(armageddon).length,2);
    for (const row of zapRows(armageddon)) {
        assert.equal(row.querySelector('.portrait').getAttribute('src'),'/characters/orksWeirdboy.png');
        assert.match(row.textContent,/Not owned/);
    }
    assert.match(armageddon.textContent, /Armageddon · Normal/);
    assert.match(armageddon.textContent, /Armageddon · Extremis/);
    assert.doesNotMatch(armageddon.textContent, /Tyranids · Normal|Upgrade priorities/);
    campaignTabs.window.close();
    const incompleteCampaign=report.campaignProgress[0];
    const savedRoster = report.roster;
    const buildOrder = goals['Indomitus Mirror'].buildOrder.map(row=>row.name);
    report.roster = [...buildOrder].reverse().map(name=>({
        ...savedRoster[0], name, id:trioCatalog.characters.find(c=>c.name===name).id,
        rank:name===buildOrder[0] ? 10 : 0
    }));
    report.campaignProgress.push({...incompleteCampaign,type:'Mirror',highestCompletedBattle:45});
    await writeFile(reportPath,JSON.stringify(report));
    const mixed = new JSDOM(await get('/campaigns'));
    const priorities = [...progressPanel(mixed,'Indomitus Mirror').querySelectorAll('.campaignPriorities')];
    const priorityNames = list => [...list.querySelectorAll('.characterCell strong')].map(el=>el.textContent);
    assert.deepEqual(priorityNames(priorities[0]),buildOrder.slice(1));
    assert.deepEqual(priorityNames(priorities[1]),buildOrder);
    mixed.window.close();
    const previousPriorities=accountPriorityCookie;
    await pinTestCharacters([report.roster[0].id],['war','campaign','raid']);
    const focusPage=new JSDOM(await get('/'));
    const focusTabs=focusPage.window.document.querySelector('[aria-label="Dashboard upgrade categories"]');
    const focusModes=[...focusTabs.querySelectorAll('[role=tab]')];
    assert.deepEqual(focusModes.slice(0,3).map(button=>button.textContent),['War','Campaigns','Raid']);
    assert.equal(focusModes[0].getAttribute('aria-selected'),'true');
    const campaignFocusPanel=focusPage.window.document.getElementById(focusModes[1].getAttribute('aria-controls'));
    assert.equal(priorityNames(campaignFocusPanel)[0],report.roster[0].name);
    assert.deepEqual(priorityNames(campaignFocusPanel).sort(),[...buildOrder].sort());
    assert.deepEqual([...campaignFocusPanel.querySelectorAll('.dashboardActionTags')].map(tag=>tag.textContent).sort(),
        ['Indomitus Mirror','Indomitus Mirror','Indomitus Mirror Elite']);
    focusPage.window.close();
    accountPriorityCookie=previousPriorities;
    report.campaignProgress.pop();
    report.roster = savedRoster;
    report.roster.push({...report.roster[0],id:'orksWeirdboy',name:'Zapspitta',rank:9});
    report.campaignProgress[0]={...incompleteCampaign,highestCompletedBattle:40,highestUnlockedBattle:40};
    await writeFile(reportPath,JSON.stringify(report));
    const completedTabs=new JSDOM(await get('/campaigns'));
    const ownedZap = zapRows(progressPanel(completedTabs,'Armageddon'));
    assert.equal(ownedZap.length,2);
    assert.ok(ownedZap[0].cells[1].querySelector('.campaignCurrent.reached .campaignCheck'));
    assert.equal(ownedZap[0].cells[2].querySelector('.reached'),null);
    assert.equal(ownedZap[1].querySelector('.reached'),null);
    for (const row of ownedZap) assert.equal(row.cells[1].textContent,'Silver I');
    report.roster.pop();
    const cleared = progressPanel(completedTabs,'Indomitus Mirror');
    assert.doesNotMatch(cleared.textContent,/100% complete|Upgrade priorities/);
    completedTabs.window.close();
    report.campaignProgress.push({...incompleteCampaign, type:'Mirror', highestCompletedBattle:75, highestConfirmedThreeStarBattle:75});
    await writeFile(reportPath,JSON.stringify(report));
    const verified = new JSDOM(await get('/campaigns'));
    const modes = progressPanel(verified,'Indomitus Mirror').querySelectorAll('.campaignSection');
    assert.ok(modes[0].querySelector('input[role="switch"]:checked:disabled'));
    assert.match(modes[0].textContent,/100% complete/);
    assert.equal(modes[0].querySelector('button').getAttribute('aria-expanded'),'false');
    assert.equal(modes[1].querySelector('button').getAttribute('aria-expanded'),'true');
    assert.doesNotMatch(modes[1].textContent,/100% complete/);
    verified.window.close();
    report.campaignProgress.pop();
    report.campaignProgress[0]=incompleteCampaign;
    await writeFile(reportPath,JSON.stringify(report));
    const dashboard = await get('/');
    const war = await get('/war-defense');
    const navigation = new JSDOM(dashboard);
    const menus = [...navigation.window.document.querySelectorAll('nav .navGroup')];
    assert.deepEqual(menus.map(menu=>menu.querySelector('summary').textContent), ['Equipment', 'Resources']);
    assert.deepEqual([...menus[1].querySelectorAll('a')].map(link=>link.textContent), ['Orbs', 'Badges']);
    assert.ok(!menus[0].querySelector('a[href="/inventory"]'));
    navigation.window.close();
    assert.match(war,/Reassess teams/);
    assert.match(war,/Rebuild both team lists from your currently synced roster/);
    assert.match(war, /defense teams/);
    assert.doesNotMatch(war, /DEFENSE SOURCE OPTIONS/);
    const catalog = JSON.parse(await readFile(path.join(root, 'data/character_catalog.json'), 'utf8'));
    assert.match(dashboard, /ACCOUNT OVERVIEW/);
    assert.match(dashboard, /Next \(\d+\)/);
    const ratings = await get('/ratings');
    assert.match(ratings, new RegExp(`${catalog.characters.length}<strong> catalog characters`));
    assert.match(ratings, /Low priority for this roster/);
    const beforeCampaignAccuracy={roster:report.roster,campaignProgress:report.campaignProgress};
    report.roster=catalog.characters.map(unit=>({...report.roster[0],id:unit.id,name:unit.name,faction:unit.faction,grandAlliance:unit.alliance}));
    report.campaignProgress=[{name:'Indomitus',type:'Standard',highestCompletedBattle:30},{name:'Saim-Hann',type:'Standard',highestCompletedBattle:75},{name:'Saim-Hann',type:'Elite',highestCompletedBattle:39}];
    await writeFile(reportPath,JSON.stringify(report));
    const campaignRatings=new JSDOM(await get('/ratings'));
    const ratingRow=name=>[...campaignRatings.window.document.querySelectorAll('tbody tr')].find(row=>row.querySelector('.characterCell')?.textContent.includes(name)||row.querySelector('td')?.textContent.includes(name));
    for(const character of catalog.characters){
        const row=ratingRow(character.name);assert.ok(row,character.name);
        if(character.campaignsRequiredIn.length===0)assert.doesNotMatch(row.textContent,/Required.*campaign/,character.name);
    }
    for(const name of ['Calgar','Azrael','Incisus'])assert.doesNotMatch(ratingRow(name).textContent,/Selected campaign helper|Required.*campaign/i);
    assert.match(ratingRow('Certus').textContent,/Required in unfinished campaign/);
    assert.match(ratingRow('Jain Zar').textContent,/Selected campaign helper/);
    assert.doesNotMatch(ratingRow('Jain Zar').textContent,/Required.*campaign/);
    assert.match(ratingRow('Bellator').textContent,/Required in unfinished campaign/);
    campaignRatings.window.close();
    const originalCookie = accountPriorityCookie;
    const clearCookie = campaigns.match(/campaign-clears-[0-9a-f]{16}/)[0];
    accountPriorityCookie = [originalCookie, clearCookie+'='+encodeURIComponent('Indomitus|Armageddon · Normal')].filter(Boolean).join('; ');
    const marked = new JSDOM(await get('/campaigns'));
    for (const label of ['Indomitus','Armageddon']) {
        const sections = progressPanel(marked,label).querySelectorAll('.campaignSection');
        assert.ok(sections[0].querySelector('input[role="switch"]:checked:enabled'));
        assert.equal(sections[0].querySelector('button').getAttribute('aria-expanded'),'false');
        assert.equal(sections[0].querySelector('.campaignPriorities'),null);
        assert.equal(sections[1].querySelector('button').getAttribute('aria-expanded'),'true');
    }
    marked.window.close();
    const adjusted = new JSDOM(await get('/ratings'));
    const adjustedRow = name=>[...adjusted.window.document.querySelectorAll('tbody tr')].find(row=>row.querySelector('.characterCell')?.textContent.includes(name));
    assert.doesNotMatch(adjustedRow('Bellator').textContent,/Required in unfinished campaign/);
    assert.match(adjustedRow('Jain Zar').textContent,/Selected campaign helper/);
    adjusted.window.close();
    accountPriorityCookie = originalCookie;
    Object.assign(report,beforeCampaignAccuracy);await writeFile(reportPath,JSON.stringify(report));
    for (const route of ['/', '/equipment', '/equipment-demand', '/abilities', '/orbs', '/ratings', '/characters', '/characters/necroSpyder', '/inventory', '/guild-raid', '/war-defense'])
    {

        const html = await get(route);
        assert.match(html, /class="accountBar"/);
        assert.match(html, /SYNTHETIC TEST FIXTURE/);
        assert.doesNotMatch(html, /<small>ACCOUNT<\/small>/);
        assert.match(html, /LEVEL<\/small><strong>52/);
        assert.doesNotMatch(html, /<small>(POWER|UNLOCKED UNITS)<\/small>/);
        assert.match(html, /MAIN RAID TEAM/);
        assert.match(html, /Sync Account/);
        assert.match(html, /Last synced:/);

    }
    const invalid = await fetch('http://127.0.0.1:3197/api/raid-selection', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ boss: 'Magnus', teamName: 'Custodes', flex: ['Ragnar', 'Ragnar'] }) });
    assert.equal(invalid.status, 400);
    const originalRoster = report.roster;
    const raidNames = ['Actus', 'Exitor-Rho', "Tan Gi'da", 'Gulgortz', 'Anuphet'];
    report.roster = raidNames.map(name => ({ ...originalRoster[0], ...catalog.characters.find(unit => unit.name === name), name, rank: 9, progressionIndex: 12, xpLevel: 35 }));
    report.roster.push({ ...originalRoster[0], id: 'necroReanimator', name: 'Reanimator' }, { ...originalRoster[0], id: 'ultraDreadnought', name: 'Galatian' });
    await writeFile(reportPath, JSON.stringify(report));
    const payload = { boss: 'Riptide', teamName: 'Ad-Mech', lineup: raidNames, flex: ['Gulgortz', 'Anuphet'], autoFlex: false, machine: 'Galatian', autoMachine: false };
    const saved = await fetch('http://127.0.0.1:3197/api/raid-selection', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    assert.equal(saved.status, 200);
    const cookie = saved.headers.get('set-cookie')?.split(';')[0];
    assert.ok(cookie);
    const savedDashboard = await fetch('http://127.0.0.1:3197/', { headers: { Cookie: cookie } });
    const savedHtml = (await savedDashboard.text()).replace(/<!--.*?-->/gs, '');
    assert.match(savedHtml, /MAIN RAID TEAM.*?Ad-Mech.*?5\/5 owned.*?Riptide · Actus · Exitor-Rho · Tan Gi&#x27;da · Gulgortz · Anuphet · MoW: Galatian/s);
    const savedPlanner = await fetch('http://127.0.0.1:3197/guild-raid', { headers: { Cookie: cookie } });
    const selectedHtml = (await savedPlanner.text()).replace(/<!--.*?-->/gs, '');
    const raidSelectionDom = new JSDOM(selectedHtml);
    const raidSelectors = raidSelectionDom.window.document.querySelectorAll('.raidOverview select');
    assert.deepEqual([...raidSelectors].map(select => select.value), ['Riptide', 'Ad-Mech']);
    assert.equal(raidSelectors[1].labels[0].firstChild.textContent,'Team Comp');
    assert.deepEqual(new Set([...raidSelectors[1].options].map(option=>option.value)),
        new Set(['Big Hit','Lavistodes','Custodes','Ad-Mech','Psyker','Battle Suit','Multi-Hit','Terminus']));
    assert.match(raidSelectionDom.window.document.querySelector('.raidLineupStrip').textContent, /Actus.*Exitor-Rho.*Tan Gi'da.*Gulgortz.*Anuphet.*Galatian/);
    assert.equal(raidSelectionDom.window.document.querySelector('[role="tablist"][aria-label="Guild Raid views"] [aria-selected="true"]').textContent, 'Battle guide');
    raidSelectionDom.window.close();
    assert.match(selectedHtml, /aria-label="Machine of War tactics".*?Galatian.*?Deploy where/s);
    assert.match(selectedHtml, /Turn orders for this archetype still need research/);
    assert.match(selectedHtml, /aria-label="Positioning guidance"/);
    assert.doesNotMatch(selectedHtml, /aria-label="Battle turn"/);
    assert.match(selectedHtml, /Anuphet/);
    assert.doesNotMatch(selectedHtml, /Plan rank materials/);
    const selectedRows = selectedHtml.match(/<tbody>(.*?)<\/tbody>/s)?.[1];
    assert.ok(selectedRows);
    assert.doesNotMatch(selectedRows, /Trajann|Vitruvius|Galatian/);
    assert.match(selectedRows, /Anuphet/);
    // One shared armor copy must follow the saved Raid lineup across every view.
    const beforeEquipment={roster:report.roster,unequippedInventory:report.unequippedInventory,equipmentAllocation:report.equipmentAllocation};
    const rhoId=catalog.characters.find(unit=>unit.name==='Exitor-Rho').id;
    const benchMeta=catalog.characters.find(unit=>unit.name==='Trajann');
    report.roster=report.roster.map(unit=>unit.id===rhoId?{...unit,faction:'AdeptusMechanicus',items:[{id:'I_Defensive_L003',name:'Grand Plated Greaves',rarity:'Legendary',level:1,slotId:'Slot2'}]}:unit);
    report.roster.push({...originalRoster[0],id:benchMeta.id,name:'Trajann',faction:'Custodes',rarity:'Legendary',progressionIndex:12,items:[{id:'I_Defensive_E003',name:'Plated Greaves',rarity:'Epic',level:1,slotId:'Slot2'}]});
    const armorTarget=(character,characterId,currentRarity)=>({character,characterId,slotId:'Slot2',currentItem:'Greaves',currentRarity,currentLevel:1,accountPriority:character==='Trajann'?100:0,recommendedItemId:'I_Defensive_L004',recommendedItem:'Grand Mantle'});
    report.equipmentAllocation={equipNow:[armorTarget('Trajann',benchMeta.id,'Epic')],buyWatch:[armorTarget('Exitor-Rho',rhoId,'Legendary')],compatibilityUnknown:[]};
    report.unequippedInventory=[{id:'I_Defensive_L004',amount:1,level:1}];
    await writeFile(reportPath,JSON.stringify(report));
    const withRaid=async route=>new JSDOM(await(await fetch('http://127.0.0.1:3197'+route,{headers:{Cookie:cookie}})).text());
    const raidEquipment=await withRaid('/equipment');
    const equipmentReady=raidEquipment.window.document.querySelector('[aria-label="Equip now"] tbody');
    assert.match(equipmentReady.textContent,/Exitor-Rho.*Grand Mantle/s);assert.doesNotMatch(equipmentReady.textContent,/Trajann/);
    assert.equal(raidEquipment.window.document.querySelector('[aria-label="Equipment upgrade focus"]').value,'priorities');
    raidEquipment.window.close();
    const rhoEquipment=await withRaid('/characters/'+rhoId);
    assert.match(rhoEquipment.window.document.querySelector('#equipment').textContent,/Equip Grand Mantle/);rhoEquipment.window.close();
    const benchEquipment=await withRaid('/characters/'+benchMeta.id);
    assert.doesNotMatch(benchEquipment.window.document.querySelector('#equipment').textContent,/Equip Grand Mantle/);benchEquipment.window.close();
    const raidCleanout=await withRaid('/inventory-cleanout');
    assert.match(raidCleanout.window.document.querySelector('[aria-label="Equip before cleaning out"] tbody').textContent,/Exitor-Rho.*Grand Mantle/s);raidCleanout.window.close();
    const raidRoster=await withRaid('/characters');
    const rhoRosterRow=raidRoster.window.document.querySelector('a[href="/characters/'+rhoId+'"]').closest('tr');
    assert.match(rhoRosterRow.textContent,/Equip Grand Mantle/);raidRoster.window.close();
    Object.assign(report,beforeEquipment);await writeFile(reportPath,JSON.stringify(report));
    const unowned = await fetch('http://127.0.0.1:3197/api/raid-selection', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...payload, machine: 'Biovore' }) });
    assert.equal(unowned.status, 400);
    const forbidden = await fetch('http://127.0.0.1:3197/api/raid-selection', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...payload, lineup: [...raidNames.slice(0, 4), 'Trajann'], flex: ['Gulgortz', 'Trajann'] }) });
    assert.equal(forbidden.status, 400);
    const dornPayload = { ...payload, boss: 'Rogal Dorn', machine: 'Reanimator' };
    const dornSave = await fetch('http://127.0.0.1:3197/api/raid-selection', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(dornPayload) });
    assert.equal(dornSave.status, 200);
    const dornCookie = dornSave.headers.get('set-cookie')?.split(';')[0];
    assert.ok(dornCookie);
    const dornResponse = await fetch('http://127.0.0.1:3197/guild-raid', { headers: { Cookie: dornCookie } });
    assert.equal(dornResponse.status, 200);
    const dornDom = new JSDOM(await dornResponse.text());
    const dornGuide = dornDom.window.document.querySelector('[aria-label="Raid battle guide"]');
    assert.match(dornGuide.textContent, /Rogal Dorn:/);
    assert.equal(dornDom.window.document.querySelectorAll('.raidOverview select')[1].value, 'Ad-Mech');
    assert.match(dornGuide.textContent, /Rear-arc attacks/);
    const dornLabels = [...dornDom.window.document.querySelectorAll('label')];
    assert.equal(dornLabels.find(label => label.textContent.startsWith('Raid boss')).querySelector('select').value, 'Rogal Dorn');
    assert.equal(dornLabels.filter(label => label.textContent.startsWith('Character slot')).length, 5);
    dornDom.window.close();
    const dornBanned = await fetch('http://127.0.0.1:3197/api/raid-selection', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...dornPayload, machine: 'Malleus Rocket Launcher' }) });
    assert.equal(dornBanned.status, 400);
    report.roster = originalRoster;
    await writeFile(reportPath, JSON.stringify(report));
    const roadmap = await get('/guild-raid');
    assert.match(roadmap, /Raid team roadmap/);
    assert.match(roadmap, /Choose 5 more characters in Team/);
    assert.match(roadmap, /<th>Rank \/ level<\/th>/);
    assert.doesNotMatch(roadmap, /<th>Role<\/th>|<th>XP level<\/th>|CORE OWNED/);
    assert.match(roadmap, /<details class="referenceDetails"><summary>Meta source<\/summary>/);
    assert.doesNotMatch(roadmap, /<details[^>]*class="referenceDetails"[^>]*open/);
    assert.match(roadmap, /<details class="navGroup"><summary[^>]*>Equipment<\/summary>/);
    assert.match(roadmap, /<summary[^>]*>Resources<\/summary>/);
    assert.doesNotMatch(roadmap, /<summary[^>]*>Roster<\/summary>/);
    assert.doesNotMatch(roadmap, /class="navMore"/);
    assert.doesNotMatch(roadmap, /href="\/review-status"/);
    assert.match(ratings, /<summary>Rating criteria<\/summary>/);
    for(const route of ['/inventory-cleanout','/reallocation']) assert.match(await get(route), /class="accountBar"/);
    const legacyTransfers=await fetch('http://127.0.0.1:3197/reallocation',{redirect:'manual'});
    assert.equal(legacyTransfers.status,307);
    assert.equal(legacyTransfers.headers.get('location'),'/equipment?tab=transfers');
    const transferTab=new JSDOM(await get('/equipment?tab=transfers'));
    assert.equal(transferTab.window.document.querySelector('[role=tab][aria-selected=true]').textContent,'Transfers');
    assert.equal(transferTab.window.document.querySelector('nav a[href="/reallocation"]'),null);
    transferTab.window.close();

    assert.match(roadmap, /Unlock selected characters to begin their upgrade plan/);
    assert.match(roadmap, /Do next · checkpoint/);
    assert.match(roadmap, /Biovore is a separate machine of war/);
    assert.match(await get('/review-status'), /Every owned character/);
    for (const route of ['/sources','/sources?item=I_Crit_L010','/shops','/farming','/material-completion','/elite-farming-gaps']) {
        const retired = await fetch('http://127.0.0.1:3197'+route);
        assert.equal(retired.status,404,route);
    }
    for (const name of ['Imospekh', 'Anuphet', 'Thutmose', 'Makhotep'])
    {
        const character = catalog.characters.find(row => row.name === name);
        assert.ok(character);
        report.roster.push({ ...report.roster[0], id: character.id, name });
    }
    await writeFile(reportPath, JSON.stringify(report));
    const unreadyLineup = new JSDOM(await get('/war-defense'));
    const warUpgrades=new JSDOM(await get('/upgrades'));
    assert.match(warUpgrades.window.document.querySelector('h1').textContent,/Guild War lineups/);
    assert.equal(warUpgrades.window.document.querySelector('[aria-label="Guild War views"] [aria-selected="true"]').textContent,'Upgrades');
    assert.equal(warUpgrades.window.document.querySelector('[aria-label="War upgrade target"]').value,'silver');
    assert.equal(warUpgrades.window.document.querySelector('a[href^="/farming"]'),null);
    assert.match(warUpgrades.window.document.querySelector('main').textContent,/characters need upgrades for this suggested five/);
    assert.equal(warUpgrades.window.document.querySelectorAll('[aria-label="Defense upgrade opportunities"] article').length,1);
    const teamUpgradeLink=unreadyLineup.window.document.querySelector('a[href^="/war-defense?view=upgrades&side=defense"]');
    assert.ok(teamUpgradeLink);
    const linkedUpgrade=new JSDOM(await get(teamUpgradeLink.getAttribute('href')));
    assert.equal(linkedUpgrade.window.document.querySelector('[aria-label="War upgrade target"]').value,'gold');
    assert.ok(linkedUpgrade.window.document.querySelector('article.warUpgradeTeam'));
    linkedUpgrade.window.close();
    warUpgrades.window.close();
    assert.ok(unreadyLineup.window.document.querySelector('.warDefenseCard'));
    assert.ok(unreadyLineup.window.document.querySelector('[aria-label="Below Gold I minimum rank"]'));
    unreadyLineup.window.close();
    for(const unit of report.roster)unit.rank=9;
    await writeFile(reportPath,JSON.stringify(report));
    const lineup = await get('/war-defense');
    assert.match(lineup, /aria-label="Imospekh \/ Aleph-Null \/ Makhotep/);
    assert.match(lineup, /class="warDeployment"[^>]*>.*?alt="Imospekh".*?alt="Makhotep"/s);
    for(const name of ['Trajann','Kariyan']){const character=catalog.characters.find(row=>row.name===name);report.roster.push({...report.roster[0],id:character.id,name,rarity:'Legendary',progressionIndex:12});}
    report.roster.find(unit=>unit.name==='Imospekh').items=[{slotId:'Slot1',id:'I_Crit_E001',name:'War test weapon',rarity:'Epic',level:5}];
    report.roster.find(unit=>unit.name==='Imospekh').rarity='Legendary';
    report.roster.find(unit=>unit.name==='Imospekh').progressionIndex=12;
    report.equipmentAllocation.equipNow=[{character:"Trajann",characterId:catalog.characters.find(character=>character.name==="Trajann").id,slotId:"Slot1",currentItem:"Old test item",currentRarity:"Epic",currentLevel:5,accountPriority:90,recommendedItemId:"I_Crit_L001",recommendedItem:"Grand Combat Knife"}];
    report.equipmentAllocation.buyWatch=[{character:"Kariyan",characterId:catalog.characters.find(character=>character.name==="Kariyan").id,slotId:"Slot1",currentItem:"Other test item",currentRarity:"Epic",currentLevel:4,accountPriority:80,recommendedItemId:"I_Crit_L001",recommendedItem:"Grand Combat Knife"}];
    report.unequippedInventory=[{id:"I_Crit_L001",amount:1,level:1}];
    await writeFile(reportPath,JSON.stringify(report));
    // This fixture checks a Raid-first user's gear allocation rather than the new campaign-first default.
    await pinTestCharacters([],['raid','campaign','war']);
    const readyEquipment=await get('/equipment');
    assert.match(readyEquipment,/aria-label="Equip now".*?<h2>Equip now.*?<td>.*?Trajann.*?<\/td>.*?Grand Combat Knife.*?Old test item/s);
    assert.doesNotMatch(readyEquipment,/>Slot[123]</);
    assert.doesNotMatch(readyEquipment,/Recipients and focus|Character Upgrade Queue|total needed item options/);
    assert.doesNotMatch(readyEquipment,/Inventory upgrade choices/);
    report.unequippedInventory[0].amount=2;
    report.unequippedInventory.push({id:"I_Crit_L001",amount:3,level:5});
    await writeFile(reportPath,JSON.stringify(report));
    const inventoryDom=new JSDOM(await get('/inventory',true));
    const knifeRows=[...inventoryDom.window.document.querySelectorAll('tbody tr')].filter(row=>row.querySelector('[data-resource-id="I_Crit_L001"]'));
    assert.equal(knifeRows.length,1,'one inventory balance per item across refinement stacks');
    assert.equal(knifeRows[0].querySelectorAll('td')[1].textContent,'5');
    assert.match(knifeRows[0].textContent,/3 × level 5.*2 × level 1/);
    report.unequippedInventory.pop();
    await writeFile(reportPath,JSON.stringify(report));
    assert.match(await get('/equipment'),/aria-label="Equip now".*?Trajann.*?Grand Combat Knife.*?Kariyan.*?Grand Combat Knife/s);
    report.unequippedInventory[0].amount=1;
    await writeFile(reportPath,JSON.stringify(report));
    const shopEquipment=await get('/equipment');
    assert.match(shopEquipment,/class="equipmentOpportunityGrid"/);
    assert.match(shopEquipment,/War test weapon · level 9/);
    assert.match(shopEquipment,/Equipment upgrade focus/);
    assert.doesNotMatch(await get('/abilities'),/Level eligible now|level eligible<\/small>/);
    assert.match(shopEquipment,/Kariyan.*?Grand Combat Knife.*?(Guild Shop|Crusade Shop|Rogue Trader)/s);
    assert.match(shopEquipment,/UTC/);
    assert.match(shopEquipment,/Random pool/);
    assert.doesNotMatch(shopEquipment,/Access unverified/);
    const tyrith=catalog.characters.find(character=>character.name==='Tyrith');
    assert.ok(tyrith);
    report.roster.push({...report.roster[0],id:tyrith.id,name:'Tyrith',rarity:'Legendary',progressionIndex:12,items:[{slotId:'Slot1',id:'I_Crit_E010',name:'Adorned Ceremonial Knife',rarity:'Epic',level:1}]});
    report.equipmentAllocation.buyWatch.push({character:'Tyrith',characterId:tyrith.id,slotId:'Slot1',preferredLegendaryItemIds:['I_Crit_L010'],preferredLegendaryItems:['Grand Ceremonial Knife']});
    await writeFile(reportPath,JSON.stringify(report));
    const tyrithPage=await get('/characters/'+tyrith.id);
    assert.match(tyrithPage,/Grand Ceremonial Knife/);
    assert.match(tyrithPage,/Crusade Shop.*?Daily \(UTC\).*?715 Crusade Credits.*?Random item pool.*?Ad refresh/s);
    const rho=catalog.characters.find(character=>character.name==='Exitor-Rho');
    assert.ok(rho);
    report.roster.push({...report.roster[0],id:rho.id,name:rho.name,faction:'AdeptusMechanicus',rarity:'Legendary',progressionIndex:12,items:[{slotId:'Slot2',id:'I_Defensive_L003',name:'Grand Plated Greaves',rarity:'Legendary',progressionIndex:12,level:1}]});
    report.unequippedInventory.push({id:'I_Defensive_L004',amount:1,level:1});
    await writeFile(reportPath,JSON.stringify(report));
    const rhoPage=await get('/characters/'+rho.id);
    assert.match(rhoPage,/Grand Mantle/);
    assert.match(rhoPage,/Equip Grand Mantle/);
    assert.match(rhoPage,/Inventory copy reserved · level 1/);
    assert.match(await get('/characters/'+rho.id,true),/data-resource-id="I_Defensive_L004".*?<img/s);
    // Shared transfer props include other characters' targets; check this character's rendered recommendations.
    assert.doesNotMatch(rhoPage.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,""),/Fine Mantle|data-resource-id="I_Defensive_R004"/);
    const abraxas=catalog.characters.find(character=>character.name==='Abraxas');
    report.roster.push({...report.roster[0],id:abraxas.id,name:'Abraxas',faction:'ThousandSons',rarity:'Legendary',progressionIndex:15,items:[{slotId:'Slot2',id:'I_Block_L006',name:'Warpforged Sigil of Corruption',rarity:'Legendary',level:11}]});
    report.unequippedInventory.push({id:'I_Block_L003',amount:1,level:1},{id:'I_Block_E006',amount:2,level:1});
    await writeFile(reportPath,JSON.stringify(report));
    const blockPage=await get('/characters/'+abraxas.id);
    assert.match(blockPage,/Refine Optimal Force Field/);
    assert.match(blockPage,/needs level 9/);
    assert.doesNotMatch(blockPage,/Equip Optimal Force Field/);
    const bellator=catalog.characters.find(character=>character.name==='Bellator');
    const abilityUnit={...report.roster[0],id:bellator.id,name:'Bellator',progressionIndex:15,xpLevel:41,grandAlliance:'Imperial',abilities:[{id:'active',level:41},{id:'passive',level:35}],items:[]};
    report.roster.push(abilityUnit);
    const savedBadges=report.abilityBadges;
    delete report.abilityBadges;
    await writeFile(reportPath,JSON.stringify(report));
    const gatedAbility=await get('/characters/'+bellator.id);
    assert.match(gatedAbility,/Ability upgrades/);
    assert.match(gatedAbility,/Level character to 42/);
    assert.match(gatedAbility,/35\/35/);
    assert.match(gatedAbility,/Badges to reach targets/);
    abilityUnit.xpLevel=44;
    await writeFile(reportPath,JSON.stringify(report));
    assert.match(await get('/characters/'+bellator.id),/XP and rarity allow level 42 · sync badges/);
    report.abilityBadges={...savedBadges,Imperial:[{rarity:'Legendary',amount:2}]};
    await writeFile(reportPath,JSON.stringify(report));
    assert.match(await get('/characters/'+bellator.id),/1 Legendary short · 2 owned \/ 3 needed/);
    report.abilityBadges.Imperial[0].amount=3;
    await writeFile(reportPath,JSON.stringify(report));
    const eligibleAbility=await get('/characters/'+bellator.id);
    assert.match(eligibleAbility,/Next level 42 eligible · badges covered/);
    assert.doesNotMatch(eligibleAbility,/check coins/i);
    abilityUnit.progressionIndex=9;abilityUnit.abilities[0].level=35;
    await writeFile(reportPath,JSON.stringify(report));
    assert.match(await get('/characters/'+bellator.id),/Ascend to Legendary/);
    abilityUnit.progressionIndex=15;
    await writeFile(reportPath,JSON.stringify(report));
    const cleanout=await get('/inventory-cleanout?scope=owned');
    assert.match(cleanout,/Owned-roster scope/);
    assert.match(cleanout,/Copy and recipient details/);
    assert.match(cleanout,/SITUATIONAL — REVIEW/);
    assert.match(cleanout,/level-1 copies|Level-1 surplus copies/);
    assert.match(cleanout,/lower-chance|Lower block chance/);
    // Automatic saved Raid focus resolves against the current roster on every route.
    for (const name of ['Laviscus', 'Gulgortz', 'Aesoth']) {
        const character = catalog.characters.find(row => row.name === name);
        report.roster.push({ ...report.roster[0], id: character.id, name, rarity: 'Legendary', progressionIndex: 12, rank: 12, xpLevel: 36,
            abilities: [{ id: 'a', level: 36 }, { id: 'p', level: 36 }] });
    }
    await writeFile(reportPath, JSON.stringify(report));
    const autoSave = await fetch('http://127.0.0.1:3197/api/raid-selection', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ boss: 'Mortarion', teamName: 'Big Hit', flex: [], autoFlex: true }) });
    assert.equal(autoSave.status, 200);
    const autoCookie = autoSave.headers.get('set-cookie').split(';')[0];
    const withAutoFocus = async route => {
        const response = await fetch('http://127.0.0.1:3197' + route, { headers: { Cookie: autoCookie } });
        assert.equal(response.status, 200);
        return (await response.text()).replace(/<!--.*?-->/gs, '');
    };
    const battleGuideHtml = await withAutoFocus('/guild-raid');
    assert.match(battleGuideHtml, /Mortarion · Kariyan · Laviscus · Trajann · Gulgortz · Aesoth/);
    const battleDom = new JSDOM(battleGuideHtml);
    const battleGuide = battleDom.window.document.querySelector('[aria-label="Raid battle guide"]');
    assert.ok(battleGuide);
    assert.equal(battleGuide.querySelectorAll('[aria-label^="Show turn "]').length, 6);
    assert.match(battleGuide.querySelector('[aria-label="Turn 1 actions"]').textContent, /Reach legal melee hexes/);
    assert.match(battleGuide.textContent, /summons take double damage/);
    const aesothId = catalog.characters.find(character => character.name === 'Aesoth').id;
    assert.ok(battleGuide.querySelector(`img[src="/characters/${aesothId}.png"]`));
    assert.match(battleGuide.textContent, /Check the matching map and tier for exact hexes/);
    battleDom.window.close();
    const atlacoya = catalog.characters.find(row => row.name === 'Atlacoya');
    report.roster.push({ ...report.roster[0], id: atlacoya.id, name: atlacoya.name, rarity: 'Rare', progressionIndex: 6, rank: 0, xpLevel: 1 });
    report.generatedAt = '2026-10-02T12:00:00.000Z';
    await writeFile(reportPath, JSON.stringify(report));
    const updatedRaid = await withAutoFocus('/guild-raid');
    assert.match(updatedRaid, /Mortarion · Kariyan · Laviscus · Trajann · Gulgortz · Atlacoya/);
    assert.match(updatedRaid, /href="\/characters\/custoAtlacoya"/);
    assert.match(updatedRaid, /Aesoth is absent: no Stand Vigil aura/);
    for (const route of ['/', '/equipment', '/abilities']) {
        assert.match(await withAutoFocus(route), /Mortarion · Kariyan · Laviscus · Trajann · Gulgortz · Atlacoya/);
    }
    report.raidBossActivity = {boss:'Hive Tyrant',battleAt:new Date().toISOString()};
    await writeFile(reportPath, JSON.stringify(report));
    const guildRaidDom = new JSDOM(await withAutoFocus('/guild-raid'));
    assert.equal(guildRaidDom.window.document.querySelector('.raidOverview select').value,'Hive Tyrant');
    assert.match(guildRaidDom.window.document.querySelector('.raidOverview').textContent,/Recent guild battle.*Hive Tyrant/);
    assert.match(guildRaidDom.window.document.querySelector('.accountRaid').textContent,/Mortarion/);
    guildRaidDom.window.close();
    console.log('PASS: production routes, report refresh, campaign planner and retired farming routes');

}
finally
{

    if (server && server.exitCode === null) { server.kill('SIGTERM'); await once(server, 'exit'); }
    await rm(cwd, { recursive: true, force: true });

}
