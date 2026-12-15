import assert from "node:assert/strict";
import test from "node:test";
import {abilityTargetMet,formatAbilityTarget} from "../src/domain/targetDisplay";

test("show current and goal even when met or exceeded",()=>{
    assert.equal(formatAbilityTarget(41,"36"),"41/36");
    assert.equal(formatAbilityTarget(20,"17"),"20/17");
    assert.equal(formatAbilityTarget(35,"26-35"),"35/26-35");
    assert.equal(formatAbilityTarget(17,"17"),"17/17");
    assert.equal(abilityTargetMet(20,"17"),true);
});

test("unmet and unknown targets stay distinct",()=>{
    assert.equal(formatAbilityTarget(20,"36"),"20/36");
    assert.equal(formatAbilityTarget(null,"36"),"?/36");
    assert.equal(formatAbilityTarget(20,"RESEARCHING"),"20");
    assert.equal(abilityTargetMet(null,"17"),false);
});
