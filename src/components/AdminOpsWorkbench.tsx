import { useCallback, useEffect, useState } from "react";
import { Activity, AlertTriangle, ArrowUpRight, CheckCircle2, ClipboardList, FileSpreadsheet, LogOut, RefreshCw, Router, ShieldCheck, Wallet, Users } from "lucide-react";
import { supabase } from "../lib/supabase";
import AdminCsvWorkbench from "./AdminCsvWorkbench";

type Commission = { id:string; user_id:string; provider_code:string; order_reference:string|null; commission_amount:number; cashback_amount:number; status:string; created_at:string };
type Withdrawal = { id:string; user_id:string; amount:number; method:string; account_name:string; account_number:string; status:string; created_at:string };
type MemberProfile = { id:string; full_name:string|null; role:string|null; referral_code:string|null };
type Module = "csv"|"commissions"|"withdrawals"|"members"|"router";
const money=(value:number)=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(value||0));
const date=(value:string)=>new Date(value).toLocaleString("id-ID",{dateStyle:"medium",timeStyle:"short"});
const provider:Record<string,string>={shopee:"Shopee",shopee_direct:"Shopee",tiktok:"TikTok",tokopedia:"Tokopedia",lazada:"Lazada",blibli:"Blibli"};

export default function AdminOpsWorkbench({email,onSignOut}:{email:string;onSignOut:()=>void}){
 const [module,setModule]=useState<Module>("commissions");
 const [commissions,setCommissions]=useState<Commission[]>([]);
 const [withdrawals,setWithdrawals]=useState<Withdrawal[]>([]);
 const [members,setMembers]=useState<MemberProfile[]>([]);
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState("");
 const load=useCallback(async()=>{
  if(!supabase)return;
  setLoading(true);setError("");
  const [c,w,p]=await Promise.all([
   supabase.from("affiliate_commissions").select("id,user_id,provider_code,order_reference,commission_amount,cashback_amount,status,created_at").eq("status","pending").order("created_at",{ascending:true}).limit(200),
   supabase.from("withdrawals").select("id,user_id,amount,method,account_name,account_number,status,created_at").in("status",["pending","approved"]).order("created_at",{ascending:true}).limit(200),
   supabase.from("profiles").select("id,full_name,role,referral_code").order("full_name",{ascending:true}).limit(500)
  ]);
  if(c.error||w.error||p.error){setError(c.error?.message||w.error?.message||p.error?.message||"Gagal membaca data admin.");}
  else{setCommissions((c.data||[]) as Commission[]);setWithdrawals((w.data||[]) as Withdrawal[]);setMembers((p.data||[]) as MemberProfile[]);}
  setLoading(false);
 },[]);
 useEffect(()=>{void load();},[load]);
 const nav:[Module,string,any,string][]=[
  ["csv","Import & Rekonsiliasi",FileSpreadsheet,"CSV"],
  ["commissions","Antrean Komisi / Cashback",ClipboardList,String(commissions.length)],
  ["withdrawals","Antrean Withdraw",Wallet,String(withdrawals.length)],
  ["members","Daftar Member",Users,String(members.length)],
  ["router","Status Router",Router,"2"]
 ];
 return <div className="ops-shell">
  <header className="ops-header"><div className="ops-brand"><span className="ops-brand-mark">FK</span><span><b>FIXKEMBALIAN</b><small>ADMIN OPERATIONS WORKBENCH</small></span></div><div className="ops-account"><span className="ops-admin-pill"><ShieldCheck size={14}/> BACKEND VERIFIED ADMIN</span><span className="ops-email">{email}</span><button className="ops-icon-button" onClick={()=>void load()} aria-label="Muat ulang"><RefreshCw size={16}/></button><button className="ops-icon-button" onClick={onSignOut} aria-label="Keluar"><LogOut size={16}/></button></div></header>
  <div className="ops-layout"><aside className="ops-sidebar"><div className="ops-side-label">OPERATIONS</div>{nav.map(([id,label,Icon,count])=><button key={id} className={"ops-nav "+(module===id?"active":"")} onClick={()=>setModule(id)}><Icon size={17}/><span>{label}</span><small>{count}</small></button>)}<div className="ops-side-note"><ShieldCheck size={16}/><span><b>Protected by FixKembalian</b><small>Role check via public.is_admin()</small></span></div></aside>
  <main className="ops-main"><div className="ops-page-head"><div><span className="ops-kicker">OPERATIONS / {module.toUpperCase()}</span><h1>{module==="csv"?"Import & Rekonsiliasi CSV":module==="commissions"?"Antrean Komisi / Cashback":module==="withdrawals"?"Antrean Withdraw Member":module==="members"?"Daftar Member Bergabung":"Status Smart-link Router"}</h1><p>Workspace admin terpisah dari pengalaman Member Wallet.</p></div><button className="ops-refresh" onClick={()=>void load()} disabled={loading}><RefreshCw size={15}/>{loading?"Memuat...":"Refresh antrean"}</button></div>
  {error&&<div className="ops-alert"><AlertTriangle size={17}/>{error}</div>}
  {module==="commissions"&&<section className="ops-panel"><div className="ops-panel-head"><div><b>Komisi menunggu review</b><small>Data dibaca melalui RLS admin FixKembalian. Tidak ada perubahan finansial dari layar ini.</small></div><span className="ops-count">{commissions.length} antrean</span></div><div className="ops-table-hint">Geser tabel ke samping untuk melihat seluruh kolom →</div><div className="ops-table-scroll"><table className="ops-table"><thead><tr><th>Order / Referensi</th><th>Member UUID</th><th>Marketplace</th><th>Komisi</th><th>Cashback</th><th>Status</th><th>Dibuat</th></tr></thead><tbody>{commissions.map(row=><tr key={row.id}><td className="ops-mono">{row.order_reference||row.id.slice(0,12)}</td><td className="ops-mono">{row.user_id}</td><td>{provider[row.provider_code]||row.provider_code}</td><td>{money(row.commission_amount)}</td><td>{money(row.cashback_amount)}</td><td><span className="ops-status pending">{row.status}</span></td><td>{date(row.created_at)}</td></tr>)}</tbody></table>{!commissions.length&&!loading&&<div className="ops-empty"><CheckCircle2 size={20}/>Tidak ada komisi pending saat ini.</div>}</div></section>}
  {module==="withdrawals"&&<section className="ops-panel"><div className="ops-panel-head"><div><b>Permintaan pencairan member</b><small>Antrean pending dan approved. Aksi approve/paid/reject belum diaktifkan pada batch shell ini.</small></div><span className="ops-count">{withdrawals.length} antrean</span></div><div className="ops-table-hint">Geser tabel ke samping untuk melihat seluruh kolom →</div><div className="ops-table-scroll"><table className="ops-table"><thead><tr><th>Member UUID</th><th>Nominal</th><th>Metode</th><th>Pemilik</th><th>Nomor tujuan</th><th>Status</th><th>Diajukan</th></tr></thead><tbody>{withdrawals.map(row=><tr key={row.id}><td className="ops-mono">{row.user_id}</td><td>{money(row.amount)}</td><td>{row.method}</td><td>{row.account_name}</td><td className="ops-mono">{row.account_number}</td><td><span className={"ops-status "+row.status}>{row.status}</span></td><td>{date(row.created_at)}</td></tr>)}</tbody></table>{!withdrawals.length&&!loading&&<div className="ops-empty"><CheckCircle2 size={20}/>Tidak ada withdraw pending / approved.</div>}</div></section>}
  {module==="members"&&<section className="ops-panel"><div className="ops-panel-head"><div><b>Member terdaftar</b><small>Read-only dari public.profiles melalui policy RLS admin yang sudah ada. Kolom dibatasi; tidak ada aksi edit atau hapus.</small></div><span className="ops-count">{members.length} member · maks. 500</span></div><div className="ops-table-hint">Geser tabel ke samping untuk melihat seluruh kolom →</div><div className="ops-table-scroll"><table className="ops-table"><thead><tr><th>Nama</th><th>Member UUID</th><th>Role</th><th>Kode referral</th></tr></thead><tbody>{members.map(row=><tr key={row.id}><td>{row.full_name||"—"}</td><td className="ops-mono">{row.id}</td><td>{row.role||"—"}</td><td className="ops-mono">{row.referral_code||"—"}</td></tr>)}</tbody></table>{!members.length&&!loading&&<div className="ops-empty"><Users size={20}/>Belum ada data member yang dapat dibaca oleh policy RLS admin.</div>}</div></section>}
  {module==="csv"&&<section className="ops-panel"><div className="ops-panel-head"><div><b>CSV intake & reconciliation</b><small>Preview dan rekonsiliasi read-only. Tidak ada penulisan ke FixKembalian Production.</small></div><span className="ops-count">TAHAP 1 · PR #5</span></div><AdminCsvWorkbench/></section>}
  {module==="router"&&<section className="ops-panel"><div className="ops-panel-head"><div><b>Router health & token generation</b><small>Ringkasan status arsitektur; bukan telemetry live dari Cloudflare.</small></div><span className="ops-count">LEGACY + NEXT</span></div><div className="ops-router-grid"><article><span className="ops-route-icon"><Router size={18}/></span><span className="ops-route-state live">LEGACY ACTIVE</span><h3>cb_ · Existing Worker</h3><p>Token lama tetap diarahkan oleh Cloudflare Worker dan tidak disentuh oleh PR ini.</p></article><article><span className="ops-route-icon"><Activity size={18}/></span><span className="ops-route-state planned">PLANNED · D1</span><h3>cbn_ · New router</h3><p>Belum diterbitkan. Jalur D1 menunggu Batch 3.2 dan pengujian cutover terpisah.</p></article></div></section>}
  <footer className="ops-footer"><span>FIXKEMBALIAN ADMIN OPS</span><span><ShieldCheck size={13}/> Authenticated via FixKembalian RPC · read-only shell</span></footer></main></div>
 </div>;
}
