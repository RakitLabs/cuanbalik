import { useState } from "react";
import { ArrowLeft, ArrowRight, Banknote, ChevronRight, CircleHelp, Copy, Eye, EyeOff, LogOut, ShieldCheck, Wallet } from "lucide-react";

type SummaryProps = { name: string; approved: string; pending: string; total: string; balance: number; onNavigate: (page: string) => void };

export function MemberHomeEnhancements({ name, approved, pending, total, balance, onNavigate }: SummaryProps) {
  return <section className="member-home-enhancements" aria-label="Ringkasan cashback">
    <article className="member-cashback-card">
      <span className="member-cashback-greeting">Halo, {name.split(" ")[0]}</span>
      <span className="member-cashback-label">Total Cashback Tercatat</span>
      <strong className="member-cashback-total">{total}</strong>
      <small className="member-cashback-disclaimer">Akumulasi tervalidasi + pending. Bukan saldo siap tarik.</small>
      <div className="member-cashback-breakdown">
        <div><small>Sudah tervalidasi</small><b>{approved}</b></div>
        <div><small>Masih pending</small><b>{pending}</b></div>
      </div>
      <button type="button" className="member-cashback-history" onClick={() => onNavigate("history")}>Lihat Riwayat / Mutasi <ArrowRight size={16}/></button>
    </article>
    <div className="member-payout-progress">
      <div><b>Progress minimum pencairan</b><strong>{new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(balance)} / Rp25.000</strong></div>
      <div className="member-payout-track"><i style={{ width: `${Math.min(100, Math.max(0, balance / 25000 * 100))}%` }}/></div>
      <small>{balance >= 25000 ? "Saldo memenuhi batas minimum pencairan." : `Kurang ${new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(25000 - balance)} untuk mencapai minimum.`}</small>
    </div>
    <div className="member-services-compact">
      <div className="member-services-title"><h2>Pilih layanan</h2><span>Layanan digital</span></div>
      <div className="member-service-grid">
        <button type="button" className="member-service-card" onClick={() => onNavigate("payout")}><i className="member-service-icon active"><Wallet size={19}/></i><span><b>Tarik Saldo</b><small>Ajukan pencairan</small></span><ChevronRight size={15}/></button>
        {["Paket Data","Token PLN","Pulsa"].map(label => <div className="member-service-card disabled" key={label} aria-disabled="true"><i className="member-service-icon muted"><Banknote size={19}/></i><span><b>{label}</b><small>Belum tersedia</small></span><em>Segera</em></div>)}
      </div>
    </div>
  </section>;
}

type PayItem = { id: string; amount: number; method: string; account_name: string; account_number: string; status: string; created_at: string };
type ProfileProps = { name: string; email: string; memberId: string; payouts: PayItem[]; onNavigate: (page: string) => void; onSignOut: () => void; onChangePassword: (password: string) => Promise<string|null> };

export function MemberProfileCenter({ name, email, memberId, payouts, onNavigate, onSignOut, onChangePassword }: ProfileProps) {
  const [section, setSection] = useState("menu");
  const [newPassword,setNewPassword]=useState(""); const [confirmPassword,setConfirmPassword]=useState(""); const [showNew,setShowNew]=useState(false); const [showConfirm,setShowConfirm]=useState(false); const [passwordBusy,setPasswordBusy]=useState(false); const [passwordMessage,setPasswordMessage]=useState("");
  const money = (value: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(value || 0));
  const date = (value: string) => new Date(value).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
  const status: Record<string, string> = { pending: "Menunggu", approved: "Diproses", paid: "Selesai", rejected: "Ditolak" };
  const method: Record<string, string> = { dana: "DANA", gopay: "GoPay", shopeepay: "ShopeePay", bank: "Transfer Bank" };
  const items = [
    { id: "security", label: "Keamanan", note: "Ganti password akun", icon: ShieldCheck },
    { id: "bank", label: "Rekening pencairan", note: "Detail penerima terakhir", icon: Banknote },
    { id: "withdrawals", label: "Riwayat penarikan", note: "Lihat di halaman Tarik Saldo", icon: Wallet },
    { id: "help", label: "Bantuan & informasi", note: "FAQ, S&K, dan Privasi", icon: CircleHelp },
  ];
  const latest = payouts[0];
  return <div className="member-profile-center">
    {section === "menu" ? <>
      <div className="member-profile-identity"><div className="member-profile-avatar">{name.slice(0,1).toUpperCase()}</div><div><b>{name}</b><span>{email}</span><small>Member CuanBalik</small><div className="member-id-copy"><code>{memberId}</code><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(memberId);}catch{const field=document.createElement("textarea");field.value=memberId;document.body.appendChild(field);field.select();document.execCommand("copy");field.remove();}}}><Copy size={13}/> Salin ID</button></div></div></div>
      <div className="member-profile-list">
        {items.map(({ id, label, note, icon: Icon }) => <button type="button" className="member-profile-item" key={id} onClick={() => id === "withdrawals" ? onNavigate("payout") : setSection(id)}><i><Icon size={18}/></i><span><b>{label}</b><small>{note}</small></span><ChevronRight size={16}/></button>)}
      </div>
      <button className="member-profile-signout" type="button" onClick={onSignOut}><LogOut size={16}/> Keluar</button>
    </> : <>
      <button className="member-profile-back" type="button" onClick={() => setSection("menu")}><ArrowLeft size={16}/> Profil</button>
      {section === "bank" && <><h2>Rekening pencairan</h2><div className="member-profile-info-card">{latest ? <div><b>{method[latest.method] || latest.method}</b><strong>{latest.account_name}</strong><code>{latest.account_number}</code><small>Data dari penarikan terakhir ({date(latest.created_at)}). Hanya tampilan, tidak mengubah rekening.</small></div> : <div><b>Belum ada rekening tersimpan</b><small>Detail penerima akan tampil setelah ada pengajuan pencairan.</small></div>}</div></>}
      {section === "security" && <><h2>Keamanan akun</h2><form className="member-security-form" onSubmit={async e=>{e.preventDefault();setPasswordMessage("");if(newPassword.length<8){setPasswordMessage("Password minimal 8 karakter.");return;}if(newPassword!==confirmPassword){setPasswordMessage("Konfirmasi password belum sama.");return;}setPasswordBusy(true);try{const error=await onChangePassword(newPassword);if(error)throw new Error(error);setNewPassword("");setConfirmPassword("");setPasswordMessage("Password berhasil diperbarui.");}catch(error:any){setPasswordMessage(error.message||"Gagal memperbarui password.");}finally{setPasswordBusy(false);}}}><p>Gunakan password baru minimal 8 karakter dan jangan bagikan kepada siapa pun.</p><label>Password baru<span className="password-field"><input type={showNew?"text":"password"} value={newPassword} onChange={e=>setNewPassword(e.target.value)} minLength={8} autoComplete="new-password" required/><button type="button" className="password-eye" aria-label={showNew?"Sembunyikan password":"Tampilkan password"} title={showNew?"Sembunyikan password":"Tampilkan password"} onClick={()=>setShowNew(v=>!v)}>{showNew?<EyeOff size={17}/>:<Eye size={17}/>}</button></span></label><label>Konfirmasi password baru<span className="password-field"><input type={showConfirm?"text":"password"} value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} minLength={8} autoComplete="new-password" required/><button type="button" className="password-eye" aria-label={showConfirm?"Sembunyikan password":"Tampilkan password"} title={showConfirm?"Sembunyikan password":"Tampilkan password"} onClick={()=>setShowConfirm(v=>!v)}>{showConfirm?<EyeOff size={17}/>:<Eye size={17}/>}</button></span></label><button className="btn primary" disabled={passwordBusy}>{passwordBusy?"Menyimpan...":"Simpan password baru"}</button>{passwordMessage&&<p className="notice" role="status">{passwordMessage}</p>}</form></>}
      {section === "help" && <><h2>Bantuan & informasi</h2><div className="member-profile-copy"><b>Bantuan / FAQ</b><p>Cashback masuk setelah transaksi diterima dan divalidasi. Pantau statusnya melalui Riwayat / Mutasi. Untuk kendala, hubungi kanal bantuan resmi FixKembalian. Jangan bagikan password atau OTP.</p><b>Syarat & Ketentuan</b><p>Cashback mengikuti data transaksi, proses validasi marketplace, dan ketentuan resmi FixKembalian. Fitur berlabel Segera belum tersedia untuk transaksi.</p><b>Privasi</b><p>Data profil, saldo, komisi, mutasi, dan penarikan ditampilkan sesuai izin akun yang sedang login. Informasi rekening hanya ditampilkan dari data penarikan yang sudah tercatat.</p></div></>}
    </>}
  </div>;
}
