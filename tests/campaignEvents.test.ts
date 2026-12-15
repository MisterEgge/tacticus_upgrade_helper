import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {campaignEvents, eventTracks} from "../src/domain/campaignEvents";
import {regularCampaignRequirements} from "../src/domain/campaigns";

test("every event has two independent tracks and three mandatory characters outside regular priorities", () => {
    const battles = JSON.parse(readFileSync("data/game/campaign-battles.json", "utf8"));
    for (const {campaign} of Object.values(battles) as {campaign:string}[]) {
        if (/ (Standard|Extremis)$/.test(campaign))
            assert.ok(Object.hasOwn(campaignEvents, campaign.replace(/ (Standard|Extremis)$/, "")), campaign);
    }
    const catalog = JSON.parse(readFileSync("data/character_catalog.json", "utf8"));
    for (const {name, campaignsRequiredIn} of catalog.characters) {
        for (const event of campaignsRequiredIn) {
            if (!regularCampaignRequirements([event]).length)
                assert.ok(campaignEvents[event as keyof typeof campaignEvents]?.includes(name), event + " " + name);
        }
    }
    assert.equal(new Set(eventTracks.map(track => track.name)).size, Object.keys(campaignEvents).length * 2);
    for (const [event, trio] of Object.entries(campaignEvents)) {
        assert.equal(new Set(trio).size, 3);
        assert.deepEqual(regularCampaignRequirements([event]), []);
        assert.deepEqual(eventTracks.filter(track => track.required === trio)
            .map(track => [track.mode, track.finalBattle, track.rank, track.ability]),
            [["Normal", 30, "Silver I", 26], ["Extremis", 30, "Adamantine III", 65]]);
    }
});
