import type {CampaignRecommendation} from "./campaigns";
import {characterPlanningPriority,PRIORITY_MODES,type PlayerPriorities} from "./playerPriorities";

export function dashboardModes(preferences:PlayerPriorities){
 return [...preferences.modes,...PRIORITY_MODES.filter(mode=>!preferences.modes.includes(mode))];
}

export function campaignFocus(plan:ReadonlyArray<{name:string;basePriorities:CampaignRecommendation[];elitePriorities:CampaignRecommendation[]}>,clears:readonly string[],preferences:PlayerPriorities){
 const seen=new Set<string>();
 return plan.flatMap(({name,basePriorities,elitePriorities})=>
  [basePriorities,elitePriorities].flatMap((goals,index)=>{
   const tag=index?name+" Elite":name;
   if(clears.includes(tag))return [];
   return goals.flatMap(goal=>{
    if(goal.currentRank===null||goal.targetRankIndex===null||goal.recommendationPriority<=0||seen.has(goal.characterId))return [];
    seen.add(goal.characterId);
    return [{id:goal.characterId,name:goal.characterName,tag,current:goal.currentRank,target:goal.targetRankIndex,
     priority:characterPlanningPriority(preferences,goal.characterId,["campaign"]),score:goal.recommendationPriority}];
   });
  })
 ).sort((a,b)=>b.priority-a.priority||b.score-a.score);
}

export type Step={kind:string;resourceId?:string|undefined;ability?:{kind:"active"|"passive";level:number|null;target:number};rank?:number;ready:boolean;label:string;detail:string;href:string};
export type FocusCandidate={id:string;name:string;icon?:string|undefined;checkpoint:boolean;raid:Step[];silver:Step[];gold:Step[]};

export function focusedUpgrades(rows:FocusCandidate[],mode:"raid"|"war",preferences:PlayerPriorities,raidCore:string[],war:ReadonlyMap<string,"gold"|"silver">){
 // Favor reserved copies and attainable steps, then the current checkpoint and core.
 const cost=(step:Step)=>step.ready?(step.kind==="equipment"?0:1):step.kind==="ability"?2:step.kind==="rank"?3:step.kind==="ascension"?4:5;
 return rows.flatMap(row=>{
  const goal=mode==="raid"?"raid":war.get(row.name);
  if(!goal)return [];
  const action=[...row[goal]].sort((a,b)=>cost(a)-cost(b))[0];
  if(!action)return [];
  const core=raidCore.includes(row.name);
  const priority=characterPlanningPriority(preferences,row.id,[mode]);
  const relevance=goal==="raid"?Number(row.checkpoint)*2+Number(core):0;
  const tag=goal==="raid"?(core?"Raid core":"Raid flex"):goal==="gold"?"Gold":"Silver";
  return [{...row,priority,relevance,action,tag}];
 }).sort((a,b)=>b.priority-a.priority||Number(b.action.ready)-Number(a.action.ready)||b.relevance-a.relevance||cost(a.action)-cost(b.action)||a.name.localeCompare(b.name));
}

export type DashboardGearRow = { character: string };
/** Raid membership precedes readiness; missing gear counts do not set spending priority. */
export function rankAccountActions<T extends {name:string;actions:Array<{ready:boolean}>}>(rows:T[],raidNames:ReadonlySet<string>,planningScores?:Record<string,number>):T[]{
 return rows.filter(row=>row.actions.length>0&&(!planningScores||(planningScores[row.name]??0)>0)).sort((a,b)=>(planningScores?(planningScores[b.name]??0)-(planningScores[a.name]??0):Number(raidNames.has(b.name))-Number(raidNames.has(a.name)))||Number(b.actions.some(action=>action.ready))-Number(a.actions.some(action=>action.ready))||a.name.localeCompare(b.name));
}
export type DashboardAbilityRow = { character: string; activeLevel: number; passiveLevel: number; activeTo17: boolean; passiveTo17: boolean };
export type DashboardFocus = { character: string; equipmentSlots: number; abilitySteps: Array<{ name: "Active" | "Passive"; level: number }> };

export function dashboardFocus(gearRows: DashboardGearRow[], abilityRows: DashboardAbilityRow[]): DashboardFocus[]
{

    const byCharacter = new Map<string, DashboardFocus>();
    function focusFor(character: string): DashboardFocus
    {

        const existing = byCharacter.get(character);
        if (existing)
        {

            return existing;

        }
        const created: DashboardFocus = { character, equipmentSlots: 0, abilitySteps: [] };
        byCharacter.set(character, created);
        return created;

    }
    for (const row of gearRows) focusFor(row.character).equipmentSlots += 1;
    for (const row of abilityRows)
    {

        const focus = focusFor(row.character);
        if (row.activeTo17) focus.abilitySteps.push({ name: "Active", level: row.activeLevel });
        if (row.passiveTo17) focus.abilitySteps.push({ name: "Passive", level: row.passiveLevel });

    }
    return [...byCharacter.values()].sort((a, b) => b.equipmentSlots - a.equipmentSlots || b.abilitySteps.length - a.abilitySteps.length || a.character.localeCompare(b.character));

}
