import {useState} from "react";
import {ReactFlow,Background,Controls,MarkerType} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {Link} from "react-router-dom";
// name|responsibility|input|output|epic|stories|consideration
const c=`Client applications|Send usage and ask for access|User activity|API requests|E7|34,35|Retry with the same event ID
Application management|Register apps, keys and customers|App and customer details|Identities and keys|E1|1,2,3,4|Hash stored secrets
API interface|Authenticate and route requests|API requests|Scoped requests|E7|6,34|Version the API
Event processing|Store and deduplicate events|Usage events|Durable events|E2|6,10,12|Queue or database is undecided
Validation layer|Check event contents|Raw events|Accepted or rejected|E2|7|Return field errors
Usage aggregation|Total usage per period|Accepted events|Period totals|E2|8,11,13|Use event time
Pricing engine|Apply a price version|Totals and plan|Charges|E3|14,15,16,17,18|Decimal arithmetic
Entitlement management|Allow or deny use|Access check|Decision|E5|24,25,26,27|Must be atomic
Credit wallets|Keep the credit ledger|Grants and deductions|Balance|E5|28,29,30,31|Append-only entries
Billing engine|Create and finalize records|Charges|Billing records|E4|19,20,21,22,23|Snapshot prices
Payment integration|Use the provider sandbox|Invoices and webhooks|Settlement status|E6|32,33|Provider is not chosen
Dashboard and reporting|Show usage and cost|Records and balances|Views|E8|36|Label estimates`.split("\n").map(l=>l.split("|"));
const views:[string,number[][]][]=[["High level",[[0,2],[2,1],[2,3],[3,4],[4,5],[5,6],[6,9],[7,8],[2,7],[9,10],[9,11]]],["Usage events",[[0,2],[2,3],[3,4],[4,5]]],["Pricing and billing",[[5,6],[6,9],[9,11]]],["Prepaid credits",[[0,2],[2,7],[7,6],[7,8],[8,11]]],["Payments",[[9,10],[10,9],[10,8]]]];
export default function Arch(){const[v,sv]=useState(0),[n,sn]=useState(0);const edges=views[v][1];
const ids=[...new Set(edges.flat())];const x=c[n];
return <><h1>System architecture</h1><p className="text-sm mb-3">Proposed and conceptual. No technology, database or provider is confirmed. Select a component for details.</p>
<div className="flex flex-wrap gap-2 mb-3">{views.map((w,i)=><button key={w[0]} className={"btn "+(i===v?"!bg-indigo-600 text-white":"")} onClick={()=>{sv(i);sn(w[1][0][0])}}>{w[0]}</button>)}</div>
<div className="box !p-0 h-96 text-slate-900"><ReactFlow key={v} fitView nodes={ids.map((i,k)=>({id:""+i,position:{x:(k%3)*220,y:Math.floor(k/3)*120},data:{label:c[i][0]},style:i===n?{borderColor:"#4f46e5",borderWidth:2}:undefined}))} edges={edges.map(e=>({id:e.join("-"),source:""+e[0],target:""+e[1],animated:!matchMedia("(prefers-reduced-motion: reduce)").matches,markerEnd:{type:MarkerType.ArrowClosed}}))} onNodeClick={(_,o)=>sn(+o.id)}><Background/><Controls/></ReactFlow></div>
<div className="box mt-3"><b>{x[0]}</b><p>{x[1]}.</p><p>Input: {x[2]}. Output: {x[3]}.</p><p>Consideration: {x[6]}.</p><p>Epic {x[4]}. Stories: {x[5].split(",").map(s=>{const i="US-"+s.padStart(2,"0");return <Link className="underline mr-2" key={s} to={"/stories/"+i}>{i}</Link>})}</p></div></>}
