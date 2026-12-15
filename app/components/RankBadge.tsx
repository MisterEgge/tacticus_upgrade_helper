import {DISPLAY_RANKS,rankName} from "../../src/domain/ranks";
import GameBadge from "./GameBadge";

export default function RankBadge({rank,decorative=false}:{rank:number|string|undefined;decorative?:boolean}) {
 const index=typeof rank==="number"?rank:DISPLAY_RANKS.findIndex(name=>name===rank);
 const name=typeof rank==="number"?rankName(rank):rank??"Unknown rank";
 const valid=Number.isInteger(index)&&index>=0&&index<DISPLAY_RANKS.length;
 const file=valid?`${DISPLAY_RANKS[index]!.split(" ")[0]!.toLowerCase()}${index%3+1}`:null;
 return <GameBadge src={file?`/ranks/${file}.png`:null} label={name} kind="rank" decorative={decorative}/>;
}
