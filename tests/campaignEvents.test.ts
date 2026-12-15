import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {campaignEvents, challenges, eventGuidance, eventMissions, eventSummary, eventTracks, readEventProgress, setEventMission, trackMilestones} from "../src/domain/campaignEvents";
import {regularCampaignRequirements} from "../src/domain/campaigns";

test("every event has two independent tracks and three mandatory characters outside regular priorities", () => {
    const battles = JSON.parse(readFileSync("data/game/campaign-battles.json", "utf8"));
    const catalog = JSON.parse(readFileSync("data/character_catalog.json", "utf8"));
    const portraits = JSON.parse(readFileSync("public/characters/manifest.json", "utf8")).characters;
    const units = new Map<string,string>(catalog.characters.map((c:{id:string;name:string})=>[c.name,c.id]));
    for (const {campaign,nodeNumber,requiredCharacterSnowprintIds} of Object.values(battles) as {
        campaign:string; nodeNumber:number; requiredCharacterSnowprintIds:string[];
    }[]) {
        if (!/ (Standard|Extremis)( Challenge)?$/.test(campaign)) continue;
        // The upstream battle catalog names Armageddon after the enemy faction.
        const name = campaign.replace(/ (Standard|Extremis)( Challenge)?$/, "");
        const event = name === "Astra Militarum" ? "Armageddon" : name;
        const trio = campaignEvents[event as keyof typeof campaignEvents];
        assert.ok(trio, campaign);
        assert.deepEqual(new Set(requiredCharacterSnowprintIds),new Set(trio.map(c=>units.get(c))),campaign);
        if (campaign.endsWith(" Challenge")) assert.ok(eventMissions.includes(nodeNumber+"B"));
    }
    for (const {name, campaignsRequiredIn} of catalog.characters) {
        for (const event of campaignsRequiredIn) {
            if (!regularCampaignRequirements([event]).length)
                assert.ok(campaignEvents[event as keyof typeof campaignEvents]?.includes(name), event + " " + name);
        }
    }
    assert.equal(new Set(eventTracks.map(track => track.name)).size, Object.keys(campaignEvents).length * 2);
    for (const [event, trio] of Object.entries(campaignEvents)) {
        assert.equal(new Set(trio).size, 3);
        assert.deepEqual(Object.keys(eventGuidance[event]!.roles),trio);
        for (const name of trio) {
            const id = units.get(name);
            assert.ok(id, name);
            assert.equal(portraits[id].name,name);
            assert.equal(readFileSync("public"+portraits[id].file).toString("ascii",1,4),"PNG");
        }
        assert.deepEqual(regularCampaignRequirements([event]), []);
        assert.deepEqual(eventTracks.filter(track => track.required === trio)
            .map(track => [track.mode, track.finalBattle, track.rank, track.ability]),
            [["Normal", 30, "Silver I", 26], ["Extremis", 30, "Adamantine III", 65]]);
    }
});

test("only Gold on every main and challenge mission completes an event track", () => {
    for (const {mode} of eventTracks) {
        let saved = readEventProgress("30",mode);
        assert.deepEqual(eventSummary(saved),{cleared:30, challengeGold:0, gold:0, complete:false});
        for (const key of eventMissions) saved = setEventMission(saved,key,"Gold");
        assert.equal(eventSummary(readEventProgress(JSON.stringify(saved),mode)).complete,true);
        for (const key of eventMissions) {
            for (const award of [...trackMilestones(mode).filter(option=>option!=="Gold"),undefined]) {
                assert.equal(eventSummary(setEventMission(saved,key,award)).complete,false,key);
            }
        }
        for (const key of challenges) {
            const challenge = setEventMission({},key,"Gold");
            assert.equal(eventSummary(challenge).cleared,parseInt(key,10));
            assert.equal(eventSummary(challenge).gold,1);
        }
        for (const invalid of ["broken","31","-1","[]",'{"99":"Gold"}']) assert.deepEqual(readEventProgress(invalid,mode),{});
    }
    const lower = '{"1":"Bronze","3B":"Silver"}';
    assert.deepEqual(readEventProgress(lower,"Normal"),JSON.parse(lower));
    assert.deepEqual(readEventProgress(lower,"Extremis"),{});
});
