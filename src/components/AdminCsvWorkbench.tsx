import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Fingerprint, ShieldCheck } from "lucide-react";
import { supabase } from "../lib/supabase";
import { canonicalRowFingerprint, parseCsvText, sha256 } from "../lib/csv-workbench.mjs";

type Market = "shopee" | "lazada" | "blibli" | "tiktok" | "tokopedia";
type TagTarget = "member_reference" | "smart_link" | "click_reference" | "campaign" | "ignore";
type PreviewRow = {
  line:number; orderReference:string; orderAmount:string; commissionAmount:string; cashbackAmount:string;
  tags:Record<string,string>; fingerprint:string; duplicate:boolean; duplicateReason:string;
  commissionVerified:false;
};
const markets:{value:Market;label:string}[]=[
  {value:"shopee",label:"Shopee"},{value:"lazada",label:"Lazada"},{value:"blibli",label:"Blibli"},
  {value:"tiktok",label:"TikTok Shop"},{value:"tokopedia",label:"Tokopedia"}
];
const tagColumns=["Tag_link1","Tag_link2","Tag_link3","Tag_link4","Tag_link5"];
const tagOptions:{value:TagTarget;label:string}[]=[
  {value:"member_reference",label:"Referensi member"},{value:"smart_link",label:"Smart-link token"},
  {value:"click_reference",label:"Click reference"},{value:"campaign",label:"Campaign"},
  {value:"ignore",label:"Abaikan"}
];
const defaults:Record<string,TagTarget>={Tag_link1:"member_reference",Tag_link2:"smart_link",Tag_link3:"click_reference",Tag_link4:"campaign",Tag_link5:"ignore"};
const aliases:Record<string,string[]> = {
  order:["order_id","order_reference","order_sn","orderid","id pesanan","nomor pesanan","no pesanan","order number"],
  orderAmount:["order_amount","order_value","total_order_value","nilai pesanan","harga pesanan"],
  commission:["commission","commission_amount","estimated_commission","total_commission","komisi","komisi estimasi"],
  cashback:["cashback","cashback_amount","member_cashback","cashback member"]
};
const key=(value:string)=>value.trim().toLowerCase().replace(/[\s-]+/g,"_");
const getField=(row:Record<string,string>, names:string[])=>{
  const found=Object.keys(row).find((header)=>names.includes(key(header)));
  return found?row[found]||"": "";
};
const money=(value:string)=>value?new Intl.NumberFormat("id-ID",{maximumFractionDigits:0}).format(Number(value.replace(/[^0-9,.-]/g,"").replace(/\.(?=\d{3}(?:\D|$))/g,"").replace(",", "."))||0):"—";

export default function AdminCsvWorkbench(){
  const [market,setMarket]=useState<Market>("shopee");
  const [fileName,setFileName]=useState("");
  const [fileDigest,setFileDigest]=useState("");
  const [headers,setHeaders]=useState<string[]>([]);
  const [rawRows,setRawRows]=useState<Record<string,string>[]>([]);
  const [mapping,setMapping]=useState<Record<string,TagTarget>>(defaults);
  const [preview,setPreview]=useState<PreviewRow[]>([]);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [checked,setChecked]=useState(false);
  const [auditReady,setAuditReady]=useState(false);
  const [auditEvents,setAuditEvents]=useState<string[]>([]);
  const tagHeaders=useMemo(()=>tagColumns.map((tag)=>headers.find((header)=>key(header)===key(tag))).filter(Boolean),[headers]);
  const counts=useMemo(()=>({
    total:preview.length,duplicates:preview.filter((row)=>row.duplicate).length,
    accepted:preview.filter((row)=>!row.duplicate).length
  }),[preview]);
  const restricted=market==="tiktok"||market==="tokopedia";
  const providerCodes=market==="shopee"?["shopee","shopee_direct"]:[market];

  const reset=(message="")=>{
    setHeaders([]);setRawRows([]);setPreview([]);setFileDigest("");setChecked(false);setAuditReady(false);setAuditEvents([]);
    setError(message);
  };
  const onFile=async(file:File|null)=>{
    reset();setFileName(file?.name||"");
    if(!file)return;
    setBusy(true);
    try{
      if(file.size>10*1024*1024)throw new Error("Ukuran CSV melebihi batas 10 MB.");
      const text=await file.text();
      const parsed=parseCsvText(text);
      const digest=await sha256(text);
      setHeaders(parsed.headers);setRawRows(parsed.rows);setFileDigest(digest);
      setAuditEvents([`FILE_SELECTED:${new Date().toISOString()}`,`PARSED_ROWS:${parsed.rows.length}`]);
    }catch(e){reset(e instanceof Error?e.message:"Gagal membaca CSV.");}
    finally{setBusy(false);}
  };
  const runDuplicateCheck=async()=>{
    if(!rawRows.length||!supabase)return;
    setBusy(true);setError("");setChecked(false);setAuditReady(false);
    try{
      const refs=rawRows.map((row)=>getField(row,aliases.order)).filter(Boolean);
      const uniqueRefs=[...new Set(refs)];
      const existing=new Set<string>();
      for(let i=0;i<uniqueRefs.length;i+=100){
        const chunk=uniqueRefs.slice(i,i+100);
        const result=await supabase.from("affiliate_commissions")
          .select("provider_code,order_reference")
          .in("provider_code",providerCodes)
          .in("order_reference",chunk);
        if(result.error)throw new Error("Pemeriksaan duplikasi terhadap data existing gagal: "+result.error.message);
        for(const row of result.data||[])existing.add(String(row.order_reference).trim().toLowerCase());
      }
      const seenOrders=new Set<string>(),seenFingerprints=new Set<string>(),rows:PreviewRow[]=[];
      for(let index=0;index<rawRows.length;index+=1){
        const raw=rawRows[index];
        const orderReference=getField(raw,aliases.order);
        const orderAmount=getField(raw,aliases.orderAmount);
        const commissionAmount=getField(raw,aliases.commission);
        const cashbackAmount=getField(raw,aliases.cashback);
        const tags:Record<string,string>={};
        for(const column of tagColumns){
          const actual=headers.find((header)=>key(header)===key(column));
          const target=mapping[column]||"ignore";
          if(actual&&target!=="ignore"&&raw[actual])tags[target]=raw[actual];
        }
        const fingerprint=await sha256(canonicalRowFingerprint({
          provider:market,orderReference,orderAmount,commissionAmount,cashbackAmount,
          ...Object.fromEntries(tagColumns.map((column)=>[column,raw[headers.find((header)=>key(header)===key(column))||""]||""]))
        }));
        const orderKey=orderReference?market+":"+orderReference.trim().toLowerCase():"";
        let duplicateReason="";
        if(orderKey&&existing.has(orderReference.trim().toLowerCase()))duplicateReason="Order sudah ada di FixKembalian (read-only check).";
        else if(orderKey&&seenOrders.has(orderKey))duplicateReason="Order duplikat di dalam file yang sama.";
        else if(seenFingerprints.has(fingerprint))duplicateReason="Fingerprint baris identik sudah muncul di file.";
        if(orderKey)seenOrders.add(orderKey);
        seenFingerprints.add(fingerprint);
        rows.push({line:index+2,orderReference,orderAmount,commissionAmount,cashbackAmount,tags,fingerprint,duplicate:Boolean(duplicateReason),duplicateReason,commissionVerified:false});
      }
      setPreview(rows);setChecked(true);
      setAuditEvents((events)=>[...events,`DUPLICATE_CHECK:${new Date().toISOString()}`,`DUPLICATES:${rows.filter((row)=>row.duplicate).length}`]);
    }catch(e){setError(e instanceof Error?e.message:"Pemeriksaan duplikasi gagal.");}
    finally{setBusy(false);}
  };
  const exportAudit=()=>{
    if(!checked||!preview.length)return;
    const audit={
      schema:"cuanbalik.csv-reconciliation-audit.v1",
      generatedAt:new Date().toISOString(),
      source:{fileName,fileSha256:fileDigest,marketplace:market,rowCount:rawRows.length},
      mapping:Object.fromEntries(tagColumns.map((tag)=>[tag,mapping[tag]||"ignore"])),
      controls:{duplicateGuard:"marketplace+order_reference and canonical row SHA-256; filename is not used as identity",productionWrites:false,commissionVerifiedAutoSet:false},
      summary:counts,
      events:[...auditEvents,`AUDIT_EXPORTED:${new Date().toISOString()}`],
      rows:preview.map((row)=>({...row,commission_verified:false,decision:row.duplicate?"SKIP_DUPLICATE":"PREVIEW_ONLY"}))
    };
    const blob=new Blob([JSON.stringify(audit,null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob);const anchor=document.createElement("a");
    anchor.href=url;anchor.download=`cuanbalik-reconciliation-${market}-${fileDigest.slice(0,12)}.json`;
    document.body.appendChild(anchor);anchor.click();anchor.remove();URL.revokeObjectURL(url);
    setAuditReady(true);
  };

  return <div className="ops-csv">
    <div className="ops-csv-intro"><div><span className="ops-kicker">CSV INTAKE / READ-ONLY RECONCILIATION</span><h2>Impor laporan marketplace</h2><p>Parser, pemetaan tag, preview, dan duplicate guard. Tahap ini tidak menulis ke FixKembalian Production.</p></div><span className="ops-csv-safe"><ShieldCheck size={14}/> READ ONLY</span></div>
    <div className="ops-csv-grid">
      <label className="ops-csv-field"><span>Marketplace</span><select value={market} onChange={(event)=>{setMarket(event.target.value as Market);setChecked(false);setPreview([]);setAuditReady(false);}}>{markets.map((item)=><option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
      <label className="ops-csv-field"><span>File laporan (.csv)</span><input type="file" accept=".csv,text/csv" onChange={(event)=>void onFile(event.target.files?.[0]||null)}/></label>
    </div>
    {fileName&&<div className="ops-csv-file"><FileSpreadsheet size={17}/><span><b>{fileName}</b><small>{rawRows.length} baris · SHA-256 {fileDigest.slice(0,18)}…</small></span></div>}
    {error&&<div className="ops-alert"><AlertTriangle size={16}/>{error}</div>}
    {headers.length>0&&<section className="ops-csv-section"><div className="ops-csv-section-head"><div><b>Mapping Tag_link1–Tag_link5</b><small>Setiap kolom sumber dapat dipetakan ke referensi yang dipakai saat rekonsiliasi.</small></div></div>
      <div className="ops-tag-map">{tagColumns.map((tag)=>{const actual=headers.find((header)=>key(header)===key(tag));return <label key={tag}><span>{tag}</span><select disabled={!actual} value={mapping[tag]||"ignore"} onChange={(event)=>{setMapping((current)=>({...current,[tag]:event.target.value as TagTarget}));setChecked(false);setPreview([]);setAuditReady(false);}}>{tagOptions.map((option)=><option key={option.value} value={option.value}>{option.label}</option>)}</select><small>{actual?"Kolom ditemukan":"Kolom tidak tersedia di file"}</small></label>;})}</div>
    </section>}
    <div className="ops-csv-warning"><AlertTriangle size={16}/><span>{restricted?<>Marketplace ini dikunci: <b>commission_verified=false</b>. Tidak ada auto-verify.</>:<>Semua baris tetap <b>commission_verified=false</b> pada tahap preview; verifikasi manual/terpisah tetap diperlukan.</>}</span></div>
    <div className="ops-csv-actions"><button className="ops-refresh" disabled={busy||!rawRows.length} onClick={()=>void runDuplicateCheck()}><Fingerprint size={15}/>{busy?"Memeriksa...":"Buat preview & cek duplikasi"}</button><button className="ops-csv-export" disabled={!checked||busy} onClick={exportAudit}><Download size={15}/> Ekspor audit JSON</button></div>
    {checked&&<><div className="ops-csv-summary"><article><small>Total baris</small><b>{counts.total}</b></article><article><small>Siap ditinjau</small><b>{counts.accepted}</b></article><article className={counts.duplicates?"has-duplicates":""}><small>Diblokir duplikat</small><b>{counts.duplicates}</b></article></div>
      <div className="ops-table-hint">Preview saja — tidak ada insert/update/upsert ke database.</div>
      <div className="ops-table-scroll"><table className="ops-table ops-csv-table"><thead><tr><th>Baris</th><th>Order ID</th><th>Nilai order</th><th>Komisi</th><th>Cashback</th><th>Tag mapping</th><th>Verifikasi</th><th>Keputusan</th></tr></thead><tbody>{preview.map((row)=><tr key={row.line}><td>{row.line}</td><td className="ops-mono">{row.orderReference||"—"}</td><td>{money(row.orderAmount)}</td><td>{money(row.commissionAmount)}</td><td>{money(row.cashbackAmount)}</td><td>{Object.entries(row.tags).map(([name,value])=><span className="ops-csv-tag" key={name}>{name}: {value}</span>)}</td><td><span className="ops-status pending">false</span></td><td><span className={"ops-status "+(row.duplicate?"pending":"approved")}>{row.duplicate?"SKIP":"PREVIEW"}</span>{row.duplicate&&<small className="ops-csv-reason">{row.duplicateReason}</small>}</td></tr>)}</tbody></table></div>
      <div className="ops-csv-audit-note"><CheckCircle2 size={16}/><span>Audit mencatat hash file, hash tiap baris, mapping, waktu pemeriksaan, keputusan duplikat, dan status verifikasi. Ekspor JSON menyimpan salinan audit pada perangkat admin.</span></div>
      {auditReady&&<p className="ops-csv-exported">Audit JSON sudah dibuat. Simpan file tersebut sebagai bukti rekonsiliasi.</p>}
    </>}
    <p className="ops-csv-footnote">Duplicate guard memakai marketplace + order reference, pemeriksaan SELECT ke antrean existing, dan SHA-256 baris kanonis. Nama file hanya metadata dan tidak pernah menjadi kunci duplikasi. Bila order reference tidak tersedia, proses tidak dapat mengklaim pemeriksaan silang database.</p>
  </div>;
}
