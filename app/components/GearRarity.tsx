import RarityBadge from "./RarityBadge";

export default function GearRarity({rarity}:{rarity:string}){
 return <span className="gearRarity" role="img" aria-label={rarity} data-rarity={rarity}><RarityBadge rarity={rarity} decorative/>{rarity}</span>;
}
