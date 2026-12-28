import { useState } from "react";
import { ArrowLeft, ArrowRight, Banknote, ChevronRight, CircleHelp, FileText, LockKeyhole, LogOut, Wallet } from "lucide-react";

type SummaryProps = { name: string; approved: string; pending: string; onNavigate: (page: string) => void };

export function MemberHomeEnhancements({ name, approved, pending, onNavigate }: SummaryProps) {
  return <section className="member-home-enhancements" aria-label="Ringkasan cashback">
    <article className="member-cashback-card">
      <span className="member-cashback-greeting">Halo, {name.split(" ")[0]}</span>
      <span className="member-cashback-label">Total Cashback</span>
      <strong className="member-cashback-total">{approved}</strong>
      <div className="member-cashback-breakdown">
        <div><small>Sudah tervalidasi</small><b>{approved}</b></div>
        <div><small>Masih pending</small><b>{pending}</b></div>
      </div>
      <button type="button" className="member-cashback-history" onClick={() => onNavigate("history")}>Lihat Riwayat / Mutasi <ArrowRight size={16}/></button>
    </article>
    <div className="member-services-compact">
      <div className="member-services-title"><h2>Pilih layanan</h2><span>Layanan digital</span></div>
      <div className="member-service-grid">
        <button type="button" className="member-service-card" onClick={() => onNavigate("payout")}><i className="member-service-icon active"><Wallet size={19}/></i><span><b>Tarik Saldo</b><small>Ajukan pencairan</small></span><ChevronRight size={15}/></button>
        {["Transfer","Paket Data","Token PLN","Pulsa"].map(label => <div className="member-service-card disabled" key={label} aria-disabled="true"><i className="member-service-icon muted"><Banknote size={19}/></i><span><b>{label}</b><small>Belum tersedia</small></span><em>Segera</em></div>)}
      </div>
    </div>
  </section>;
}

type PayItem = { id: string; amount: number; method: string; account_name: string; account_number: string; status: string; created_at: string };
type ProfileProps = { name: string; email: string; payouts: PayItem[]; onSignOut: () => void };

export function MemberProfileCenter({ name, email, payouts, onSignOut }: ProfileProps) {
  const [section, setSection] = useState("menu");
  const money = (value: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(value || 0));
  const date = (value: string) => new Date(value).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
  const status: Record<string, string> = { pending: "Menunggu", approved: "Diproses", paid: "Selesai", rejected: "Ditolak" };
  const method: Record<string, string> = { dana: "DANA", gopay: "GoPay", shopeepay: "ShopeePay", bank: "Transfer Bank" };
  const items = [
    { id: "bank", label: "Rekening pencairan", note: "Detail penerima terakhir", icon: Banknote },
    { id: "withdrawals", label: "Riwayat penarikan", note: "Status pencairan", icon: Wallet },
    { id: "help", label: "Bantuan & informasi", note: "FAQ, S&K, dan Privasi", icon: CircleHelp },
  ];
  const latest = payouts[0];
  return <div className="member-profile-center">
    {section === "menu" ? <>
      <div className="member-profile-identity"><div className="member-profile-avatar">{name.slice(0,1).toUpperCase()}</div><div><b>{name}</b><span>{email}</span><small>Member CuanBalik</small></div></div>
      <div className="member-profile-list">
        {items.map(({ id, label, note, icon: Icon }) => <button type="button" className="member-profile-item" key={id} onClick={() => setSection(id)}><i><Icon size={18}/></i><span><b>{label}</b><small>{note}</small></span><ChevronRight size={16}/></button>)}
      </div>
      <button className="member-profile-signout" type="button" onClick={onSignOut}><LogOut size={16}/> Keluar</button>
    </> : <>
      <button className="member-profile-back" type="button" onClick={() => setSection("menu")}><ArrowLeft size={16}/> Profil</button>
      {section === "bank" && <><h2>Rekening pencairan</h2><div className="member-profile-info-card">{latest ? <div><b>{method[latest.method] || latest.method}</b><strong>{latest.account_name}</strong><code>{latest.account_number}</code><small>Data dari penarikan terakhir ({date(latest.created_at)}). Hanya tampilan, tidak mengubah rekening.</small></div> : <div><b>Belum ada rekening tersimpan</b><small>Detail penerima akan tampil setelah ada pengajuan pencairan.</small></div>}</div></>}
      {section === "withdrawals" && <><h2>Riwayat penarikan</h2><div className="member-profile-history">{payouts.length ? payouts.map(item => <article key={item.id}><span><b>{money(item.amount)}</b><small>{method[item.method] || item.method} · {item.account_name} · {date(item.created_at)}</small></span><em>{status[item.status] || item.status}</em></article>) : <p>Belum ada riwayat penarikan.</p>}</div></>}
      {section === "help" && <><h2>Bantuan & informasi</h2><div className="member-profile-copy"><b>Bantuan / FAQ</b><p>Cashback masuk setelah transaksi diterima dan divalidasi. Pantau statusnya melalui Riwayat / Mutasi. Untuk kendala, hubungi kanal bantuan resmi FixKembalian. Jangan bagikan password atau OTP.</p><b>Syarat & Ketentuan</b><p>Cashback mengikuti data transaksi, proses validasi marketplace, dan ketentuan resmi FixKembalian. Fitur berlabel Segera belum tersedia untuk transaksi.</p><b>Privasi</b><p>Data profil, saldo, komisi, mutasi, dan penarikan ditampilkan sesuai izin akun yang sedang login. Informasi rekening hanya ditampilkan dari data penarikan yang sudah tercatat.</p></div></>}
    </>}
  </div>;
}
