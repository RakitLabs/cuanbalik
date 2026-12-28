import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Fingerprint, ShieldCheck } from "lucide-react";
import { supabase } from "../lib/supabase";
import { canonicalRowFingerprint, cleanCell, getAliasedField, normalizeColumnKey, parseCsvText, parseLocalizedAmount, sha256 } from "../lib/csv-workbench.mjs";

type Market = "shopee" | "lazada" | "blibli" | "tiktok" | "tokopedia";
type TagTarget = "member_reference" | "smart_link" | "click_reference" | "campaign" | "ignore";
type PreviewStatus = "Selesai" | "Tertunda" | "Tidak Valid" | "Duplikat" | "Tanpa Tag";
type PreviewRow = {
  status:PreviewStatus;
  line:number; orderReference:string; orderAmount:string; commissionAmount:string; cashbackAmount:string;
  storeType:string; productName:string; campaignName:string; purchaseStatus:string;
  tags:Record<string,string>; fingerprint:string; duplicate:boolean; duplicateReason:string; reason:string;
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
const defaultsForMarket=(market:Market):Record<string,TagTarget>=>market==="shopee"?({Tag_link1:"member_reference",Tag_link2:"smart_link",Tag_link3:"click_reference",Tag_link4:"campaign",Tag_link5:"ignore"}):({Tag_link1:"ignore",Tag_link2:"ignore",Tag_link3:"ignore",Tag_link4:"ignore",Tag_link5:"ignore"});
const key=(value:string)=>normalizeColumnKey(value);
const money=(value:string)=>{
  const amount=parseLocalizedAmount(value);
  return amount===null?"—":new Intl.NumberFormat("id-ID",{minimumFractionDigits:amount%1?2:0,maximumFractionDigits:2}).format(amount);
};

export default function AdminCsvWorkbench(){
  const [market,setMarket]=useState<Market>("shopee");
  const [fileName,setFileName]=useState("");
  const [fileDigest,setFileDigest]=useState("");
  const [headers,setHeaders]=useState<string[]>([]);
  const [rawRows,setRawRows]=useState<Record<string,string>[]>([]);
  const [mapping,setMapping]=useState<Record<string,TagTarget>>(()=>defaultsForMarket("shopee"));
  const [statusFilter,setStatusFilter]=useState<"Semua"|PreviewStatus>("Semua");
  const [showAllSkip,setShowAllSkip]=useState(false);
  const [preview,setPreview]=useState<PreviewRow[]>([]);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [checked,setChecked]=useState(false);
  const [auditReady,setAuditReady]=useState(false);
  const [auditEvents,setAuditEvents]=useState<string[]>([]);
  const counts=useMemo(()=>({
    total:preview.length,duplicates:preview.filter((row)=>row.status==="Duplikat").length,
    noTag:preview.filter((row)=>row.status==="Tanpa Tag").length,
    accepted:preview.filter((row)=>row.status!=="Duplikat"&&row.status!=="Tidak Valid"&&row.status!=="Tanpa Tag").length
  }),[preview]);
  const restricted=market==="tiktok"||market==="tokopedia";
  const noTagCount=counts.noTag;
  const visiblePreview=useMemo(()=>preview.filter((row)=>(statusFilter==="Semua"||row.status===statusFilter)&&(showAllSkip||statusFilter!=="Semua"||row.status!=="Tanpa Tag")),[preview,statusFilter,showAllSkip]);
  const providerCodes=market==="shopee"?["shopee","shopee_direct"]:[market];

  const reset=(message="")=>{
    setHeaders([]);setRawRows([]);setPreview([]);setFileDigest("");setChecked(false);setAuditReady(false);setAuditEvents([]);
    setError(message);
  };
  const readFileText=(file:File)=>new Promise<string>((resolve,reject)=>{
    if(typeof file.text==="function"){file.text().then(resolve,reject);return;}
    const reader=new FileReader();reader.onload=()=>typeof reader.result==="string"?resolve(reader.result):reject(new Error("Hasil pembacaan file bukan teks."));reader.onerror=()=>reject(reader.error||new Error("Gagal membaca file dari penyimpanan perangkat."));reader.onabort=()=>reject(new Error("Pembacaan file dibatalkan."));reader.readAsText(file,"UTF-8");
  });
  const onFile=async(file:File|null)=>{
    if(!file)return;
    setError("");setBusy(true);setFileName(file.name);
    try{
      if(!file.name.toLowerCase().endsWith(".csv"))throw new Error("Pilih file berekstensi .csv.");
      if(file.size>10*1024*1024)throw new Error("Ukuran CSV melebihi batas 10 MB.");
      if(file.size===0)throw new Error("File CSV kosong.");
      const text=await readFileText(file);
      const parsed=parseCsvText(text);
      const digest=await sha256(text);
      setHeaders(parsed.headers);setRawRows(parsed.rows);setPreview([]);setFileDigest(digest);setChecked(false);setAuditReady(false);
      setAuditEvents([`FILE_SELECTED:${new Date().toISOString()}`,`PARSED_ROWS:${parsed.rows.length}`]);
    }catch(e){setHeaders([]);setRawRows([]);setPreview([]);setFileDigest("");setChecked(false);setAuditReady(false);setError(e instanceof Error?e.message:"Gagal membaca CSV. Coba pilih ulang file.");}
    finally{setBusy(false);}
  };
  const runDuplicateCheck=async()=>{
    if(!rawRows.length||!supabase)return;
    setBusy(true);setError("");setChecked(false);setAuditReady(false);
    try{
      const refs=rawRows.map((row)=>getAliasedField(row,"order")).filter(Boolean);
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
        const orderReference=getAliasedField(raw,"order");
        const orderAmount=getAliasedField(raw,"orderAmount");
        const commissionAmount=getAliasedField(raw,"commission");
        const cashbackAmount=getAliasedField(raw,"cashback");
        const storeType=getAliasedField(raw,"storeType");
        const productName=getAliasedField(raw,"productName");
        const campaignName=getAliasedField(raw,"campaignName");
        const purchaseStatus=getAliasedField(raw,"purchaseStatus");
        const tags:Record<string,string>={};
        for(const column of tagColumns){
          const actual=headers.find((header)=>key(header)===key(column));
          const target=mapping[column]||"ignore";
          const value=actual?cleanCell(raw[actual]):"";
          if(actual&&target!=="ignore"&&value)tags[column]=target+" → "+value;
        }
        const fingerprint=await sha256(canonicalRowFingerprint({
          provider:market,
          ...Object.fromEntries(Object.entries(raw).map(([header,value])=>[header,cleanCell(value)]))
        }));
        const orderKey=orderReference?market+":"+orderReference.trim().toLowerCase():"";
        const commissionValue=parseLocalizedAmount(commissionAmount);
        const sourceStatus=purchaseStatus.toLowerCase();
        let status:PreviewStatus="Tidak Valid";
        if(/batal|dibatalkan|cancel|refund|invalid|gagal|rejected|ditolak|void/.test(sourceStatus))status="Tidak Valid";
        else if(/selesai|completed|complete|approved|disetujui|paid|berhasil/.test(sourceStatus))status="Selesai";
        else if(/tertunda|pending|proses|process|menunggu|diproses|belum/.test(sourceStatus))status="Tertunda";
        else if(orderReference&&commissionValue!==null)status="Tertunda";
        let duplicateReason="";
        let reason="Status sumber marketplace perlu ditinjau.";
        if(orderKey&&existing.has(orderReference.trim().toLowerCase()))duplicateReason="Order sudah ada di FixKembalian (read-only check).";
        else if(orderKey&&seenOrders.has(orderKey))duplicateReason="Order duplikat di dalam file yang sama.";
        else if(seenFingerprints.has(fingerprint))duplicateReason="Fingerprint baris identik sudah muncul di file.";
        if(orderKey)seenOrders.add(orderKey);
        seenFingerprints.add(fingerprint);
        if(duplicateReason){status="Duplikat";reason=duplicateReason;}
        else if(!orderReference){status="Tidak Valid";reason="ID/Kode Pesanan tidak ditemukan.";}
        else if(commissionValue===null){status="Tidak Valid";reason="Komisi bersih kosong atau bukan angka yang valid.";}
        else if(Object.keys(tags).length===0){status="Tanpa Tag";reason="Tidak ada nilai Tag_link yang dipetakan ke target aktif.";}
        else if(status==="Tidak Valid"){reason="Status pembelian sumber menunjukkan pembatalan/penolakan.";}
        else if(status==="Selesai"){reason="Status pembelian sumber menunjukkan transaksi selesai; tetap perlu pemeriksaan manual." ;}
        else {status="Tertunda";reason="Menunggu pemeriksaan manual dan rekonsiliasi." ;}
        rows.push({line:index+2,status,orderReference,orderAmount,commissionAmount,cashbackAmount,storeType,productName,campaignName,purchaseStatus,tags,fingerprint,duplicate:Boolean(duplicateReason),duplicateReason,reason,commissionVerified:false});
      }
      setPreview(rows);setChecked(true);setShowAllSkip(false);setStatusFilter("Semua");
      setAuditEvents((events)=>[...events,`DUPLICATE_CHECK:${new Date().toISOString()}`,`DUPLICATES:${rows.filter((row)=>row.status==="Duplikat").length}`,`TAGGED_ROWS:${rows.filter((row)=>Object.keys(row.tags).length>0).length}`,`WITHOUT_TAG:${rows.filter((row)=>row.status==="Tanpa Tag").length}`,`ACTIONABLE_CANDIDATES:${rows.filter((row)=>row.status==="Selesai"||row.status==="Tertunda").length}`]);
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
      controls:{duplicateGuard:"marketplace+order_reference and SHA-256 of every canonical source column; filename is not used as identity",productionWrites:false,commissionVerifiedAutoSet:false,sourceColumnsHashed:"all source report columns"},
      summary:counts,
      events:[...auditEvents,`AUDIT_EXPORTED:${new Date().toISOString()}`],
      rows:preview.map((row)=>({...row,commission_verified:false,decision:row.status==="Duplikat"?"SKIP_DUPLICATE":row.status==="Tidak Valid"?"SKIP_INVALID":row.status==="Tanpa Tag"?"SKIP_NO_TAG":"PREVIEW_ONLY",actionable:row.status==="Selesai"||row.status==="Tertunda"}))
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
      <label className="ops-csv-field"><span>Marketplace</span><select value={market} onChange={(event)=>{setMarket(event.target.value as Market);setMapping(defaultsForMarket(event.target.value as Market));setStatusFilter("Semua");setChecked(false);setPreview([]);setAuditReady(false);setShowAllSkip(false);}}>{markets.map((item)=><option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
      <label className="ops-csv-field"><span>File laporan (.csv)</span><input type="file" accept=".csv,text/csv,application/vnd.ms-excel,application/octet-stream" onChange={(event)=>void onFile(event.target.files?.[0]||null)}/></label>
    </div>
    {fileName&&<div className="ops-csv-file"><FileSpreadsheet size={17}/><span><b>{fileName}</b><small>{rawRows.length} baris · SHA-256 {fileDigest.slice(0,18)}…</small></span></div>}
    {error&&<div className="ops-alert"><AlertTriangle size={16}/>{error}</div>}
    {headers.length>0&&<section className="ops-csv-section"><div className="ops-csv-section-head"><div className="ops-csv-section-title"><b>Mapping Tag_link1–Tag_link5</b><small>Kolom tag kosong, null, atau NaN diperlakukan sebagai nilai kosong. Default otomatis mengikuti profil marketplace; dropdown dapat diubah sebagai override.</small></div></div>
      <div className="ops-tag-map">{tagColumns.map((tag)=>{const actual=headers.find((header)=>key(header)===key(tag));return <label key={tag}><span>{tag}</span><select disabled={!actual} value={mapping[tag]||"ignore"} onChange={(event)=>{setMapping((current)=>({...current,[tag]:event.target.value as TagTarget}));setChecked(false);setPreview([]);setAuditReady(false);setShowAllSkip(false);}}>{tagOptions.map((option)=><option key={option.value} value={option.value}>{option.label}</option>)}</select><small>{actual?"Kolom ditemukan":"Kolom tidak tersedia di file"}</small></label>;})}</div>
    </section>}
    <div className="ops-csv-warning"><AlertTriangle size={16}/><span>{restricted?<>Marketplace ini dikunci: <b>commission_verified=false</b>. Tidak ada auto-verify.</>:<>Semua baris tetap <b>commission_verified=false</b> pada tahap preview; verifikasi manual/terpisah tetap diperlukan.</>}</span></div>
    <div className="ops-csv-actions"><button className="ops-refresh" disabled={busy||!rawRows.length} onClick={()=>void runDuplicateCheck()}><Fingerprint size={15}/>{busy?"Memeriksa...":"Buat preview & cek duplikasi"}</button><button className="ops-csv-export" disabled={!checked||busy} onClick={exportAudit}><Download size={15}/> Ekspor audit JSON</button></div>
    {checked&&<><div className="ops-csv-summary"><article><small>Total baris</small><b>{counts.total}</b></article><article><small>Siap ditinjau</small><b>{counts.accepted}</b></article><article className={counts.duplicates?"has-duplicates":""}><small>Diblokir duplikat</small><b>{counts.duplicates}</b></article><article><small>Tanpa Tag · SKIP</small><b>{counts.noTag}</b></article></div>
      <div className="ops-csv-table-tools"><div className="ops-table-hint">Tampilan awal memprioritaskan semua baris bertag, termasuk Duplikat dan Tidak Valid. Baris Tanpa Tag disembunyikan; seluruh baris tetap masuk audit JSON.</div><div className="ops-csv-table-controls"><button type="button" className="ops-csv-skip-toggle" aria-pressed={showAllSkip} onClick={()=>setShowAllSkip((value)=>!value)}>{showAllSkip?"Sembunyikan Tanpa Tag":"Tampilkan baris Tanpa Tag"} <span>{noTagCount}</span></button><label className="ops-csv-filter">Filter status<select value={statusFilter} onChange={(event)=>setStatusFilter(event.target.value as "Semua"|PreviewStatus)}><option>Semua</option><option>Selesai</option><option>Tertunda</option><option>Tidak Valid</option><option>Duplikat</option><option>Tanpa Tag</option></select></label></div></div>
      <div className="ops-table-scroll"><table className="ops-table ops-csv-table"><thead><tr><th>Baris</th><th>ID Pemesanan / Kode Pesanan Affiliate</th><th>Nama Barang</th><th>Tipe Toko</th><th>Kampanye Partner</th><th>Status Pembelian</th><th>Nilai order</th><th>Komisi Bersih Affiliate</th><th>Cashback</th><th>Tag mapping</th><th>Status</th><th>Keterangan</th><th>Verifikasi</th><th>Keputusan</th></tr></thead><tbody>{visiblePreview.map((row)=><tr key={row.line} className={row.status==="Duplikat"?"ops-csv-row-duplicate":row.status==="Tidak Valid"?"ops-csv-row-invalid":""}><td>{row.line}</td><td className="ops-mono">{row.orderReference||"—"}</td><td>{row.productName||"—"}</td><td>{row.storeType||"—"}</td><td>{row.campaignName||"—"}</td><td>{row.purchaseStatus||"—"}</td><td>{money(row.orderAmount)}</td><td>{money(row.commissionAmount)}</td><td>{money(row.cashbackAmount)}</td><td>{Object.entries(row.tags).map(([name,value])=><span className="ops-csv-tag" key={name}>{name}: {value}</span>)}</td><td><span className={"ops-status "+(row.status==="Selesai"?"ops-status-done":row.status==="Tertunda"?"ops-status-wait":row.status==="Tidak Valid"?"ops-status-invalid":row.status==="Tanpa Tag"?"ops-status-no-tag":"ops-status-duplicate")}>{row.status}</span></td><td className="ops-csv-reason-cell">{row.reason}</td><td><span className="ops-status pending">false</span></td><td><span className={"ops-status "+(row.status==="Duplikat"||row.status==="Tidak Valid"?"ops-status-invalid":row.status==="Tanpa Tag"?"ops-status-no-tag":"approved")}>{row.status==="Duplikat"||row.status==="Tidak Valid"||row.status==="Tanpa Tag"?"SKIP":"PREVIEW"}</span>{row.duplicateReason&&<small className="ops-csv-reason">{row.duplicateReason}</small>}</td></tr>)}</tbody></table>{visiblePreview.length===0&&<div className="ops-csv-empty-filter">Tidak ada baris untuk filter status ini.</div>}</div>
      <div className="ops-csv-audit-note"><CheckCircle2 size={16}/><span>Audit mencatat hash file, hash setiap kolom sumber, mapping, waktu pemeriksaan, keputusan duplikat, dan status verifikasi. Ekspor JSON menyimpan salinan audit pada perangkat admin.</span></div>
      {auditReady&&<p className="ops-csv-exported">Audit JSON sudah dibuat. Simpan file tersebut sebagai bukti rekonsiliasi.</p>}
    </>}
    <p className="ops-csv-footnote">Duplicate guard memakai marketplace + order reference, pemeriksaan SELECT ke antrean existing, dan SHA-256 seluruh kolom sumber. Nama file hanya metadata dan tidak pernah menjadi kunci duplikasi. Bila order reference tidak tersedia, proses tidak dapat mengklaim pemeriksaan silang database.</p>
  </div>;
}
