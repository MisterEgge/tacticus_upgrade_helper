export function abilityTargetMet(current:number|null|undefined,target:number|string|null|undefined):boolean
{
    const goal=typeof target==="number"?target:target?.match(/\d+/)?.[0];
    return current!==null&&current!==undefined&&goal!==undefined&&goal!==null&&current>=Number(goal);
}

export function formatAbilityTarget(current:number|null|undefined,target:number|string|null|undefined):string
{
    const level = current ?? "?";
    return target != null && /^\d/.test(String(target)) ? `${level}/${target}` : String(level);
}
