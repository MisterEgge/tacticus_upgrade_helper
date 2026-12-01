import {redirect} from "next/navigation";

export default async function Upgrades({searchParams}:{searchParams:Promise<{team?:string;side?:string;tier?:string}>}){
    const selected=await searchParams;
    const query=new URLSearchParams({view:"upgrades"});
    for(const key of ["team","side","tier"] as const)if(selected[key])query.set(key,selected[key]!);
    redirect(`/war-defense?${query.toString()}`);
}
