"use client";
import type {ReactNode} from "react";
import {useGearTransfers,type ReallocationProps} from "../reallocation/ReallocationPlanner";
import ResourceName from "./ResourceName";
import {equipmentSlotLabel} from "./EquipmentSlot";

export default function GearTransferSource({context,characterId,slotId,children}:{context:ReallocationProps;characterId:string;slotId:string;children:ReactNode}){
 const {transfers}=useGearTransfers(context);
 const transfer=transfers.find(item=>item.recipientId===characterId&&item.recipientSlot===slotId);
 return transfer?<div className="equipmentSlotAction"><strong>Move <ResourceName id={transfer.itemId} name={transfer.itemName}/> from {transfer.character} ({equipmentSlotLabel(transfer.slotId)})</strong><small>Replace {transfer.replacesName} Lv {transfer.replacesLevel} with the Lv {transfer.level} copy.</small></div>:children;
}
