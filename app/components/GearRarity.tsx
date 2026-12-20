import RarityBadge from "./RarityBadge";

export default function GearRarity({rarity}:{rarity:string}){
 return <span className="gearRarity" role="img" aria-label={rarity} data-rarity={rarity}><span className="gearRarityArt"><RarityBadge rarity={rarity} decorative/></span>{rarity}</span>;
}

export function GearLevel({rarity,level}:{rarity?:string|undefined;level:number}){
 return <small className="gearLevel">{rarity&&<GearRarity rarity={rarity}/>} Level {level}</small>;
}
