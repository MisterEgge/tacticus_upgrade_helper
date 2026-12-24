"use client";

import {createContext,useCallback,useContext,useEffect,useState,type ReactNode} from "react";
import {useRouter} from "next/navigation";
import {campaignThreeStarComplete,campaignThreeStarStorageKey,CAMPAIGN_THREE_STAR_EVENT} from "../../src/domain/campaigns";
import {eventSummary,readEventProgress,type EventMode} from "../../src/domain/campaignEvents";

type Clear = {title:string; confirmed:boolean; saved:boolean};
type Changes = Record<string,boolean>;
const ClearContext=createContext<{changes:Changes; mark:(title:string,checked:boolean)=>void}|null>(null);

export function CampaignClears({children}:{children:ReactNode}){
    const [changes,setChanges]=useState<Changes>({});
    const mark=useCallback((title:string,checked:boolean)=>{
        setChanges(previous=>({...previous,[title]:checked}));
    },[]);
    return <ClearContext.Provider value={{changes,mark}}>{children}</ClearContext.Provider>;
}

function useClear({title,confirmed,saved}:Clear){
    const context=useContext(ClearContext);
    if(!context)throw new Error("Missing CampaignClears");
    return {complete:confirmed||(context.changes[title]??saved),mark:context.mark};
}

function Difficulty({label,clear}:{label:string;clear:Clear}){
    const {complete}=useClear(clear);
    return <span>{label}{complete&&<strong aria-label="Fully cleared" role="img">✓</strong>}</span>;
}

export function CampaignFooter({first,second,event=false}:{first:Clear;second:Clear;event?:boolean}){
    return <span className="campaignFooter">
        <Difficulty label="Normal" clear={first}/>
        <Difficulty label={event?"Extremis":"Elite"} clear={second}/>
    </span>;
}

type Props = {
    name:string;
    children:ReactNode;
    priorities?:ReactNode;
    cookie:string;
    clear:Clear;
} & ({mode:"Regular"|"Elite"; finalBattle:number|null} | {mode:EventMode});

function updateClears(cookie:string, title:string, checked:boolean) {
    const raw = document.cookie.split("; ").find(row=>row.startsWith(cookie+"="))?.slice(cookie.length+1);
    const clears = new Set(raw ? decodeURIComponent(raw).split("|") : []);
    if (checked) clears.add(title);
    else clears.delete(title);
    document.cookie = `${cookie}=${encodeURIComponent([...clears].join("|"))}; Path=/; Max-Age=31536000; SameSite=Lax`;
}

export default function CampaignSection(props:Props) {
    const {name,mode,priorities,children,cookie,clear} = props;
    const router = useRouter();
    const event = mode === "Normal" || mode === "Extremis";
    const {title,confirmed,saved}=clear;
    const {complete,mark}=useClear(clear);
    const [open,setOpen] = useState(!complete);
    const legacyKey = event ? "tacticus:campaign-event:"+name :
        campaignThreeStarStorageKey(mode === "Regular" ? name+" Regular" : name);
    const final = "finalBattle" in props ? props.finalBattle : null;

    useEffect(()=>{
        // Import only full legacy clears. A main-path clear alone never proves Gold.
        const previous = localStorage.getItem(legacyKey);
        const migrated = previous !== null && (mode === "Normal" || mode === "Extremis"
            ? eventSummary(readEventProgress(previous,mode)).complete
            : campaignThreeStarComplete(Number(previous),final));
        if (migrated && !saved) {
            updateClears(cookie,title,true);
            localStorage.removeItem(legacyKey);
            mark(title,true);
            setOpen(false);
            router.refresh();
        }
    },[cookie,title,legacyKey,mode,final,saved,router,mark]);

    function toggle(checked:boolean) {
        updateClears(cookie,title,checked);
        localStorage.removeItem(legacyKey);
        mark(title,checked);
        setOpen(!checked);
        if (!event) window.dispatchEvent(new Event(CAMPAIGN_THREE_STAR_EVENT));
        router.refresh();
    }

    const requirement = event ? "Gold on every mission, including challenges" : "3★ on every mission";
    return <section className="panel detailPanel campaignSection">
        <div className="campaignHeader">
            <button type="button" className="campaignSectionToggle" aria-expanded={open} onClick={()=>setOpen(!open)}>
                <h2>{title}</h2>
                <span className="campaignChevron" aria-hidden="true">{open ? "▴" : "▾"}</span>
            </button>
            <label className="campaignClear" title={requirement}>
                <input type="checkbox" role="switch" checked={complete} disabled={confirmed}
                    aria-label={title+" Fully Cleared"} aria-description={requirement}
                    onChange={e=>toggle(e.currentTarget.checked)}/>
                {complete ? <strong className="campaignComplete">✓ 100% complete</strong> : "Fully Cleared"}
            </label>
        </div>
        {open && <div className="campaignSectionBody">
            {!complete && priorities}
            {children}
        </div>}
    </section>;
}
