import { useState } from "react";
import { Activity, ArrowDownToLine, ArrowLeft, ArrowRight, ArrowRightLeft, Banknote, BookOpen, ChevronRight, CircleHelp, FileText, LockKeyhole, LogOut, ShieldCheck, Smartphone, Wallet } from "lucide-react";

type SummaryProps = {
  approved: string;
  pending: string;
  balance: string;
  ledgerCount: number;
  onNavigate: (page: string) => void;
};

export function MemberHomeEnhancements({ approved, pending, balance, ledgerCount, onNavigate }: SummaryProps) {
  const cards = [
    { title: "Cashback disetujui", value: approved, note: "Akumulasi cashback tervalidasi", icon: Wallet, tone: "indigo", page: "history", action: "Lihat riwayat" },
    { title: "Dalam proses", value: pending, note: "Menunggu pencocokan / review", icon: Activity, tone: "amber", page: "history", action: "Pantau proses" },
    { title: "Saldo tersedia", value: balance, note: "Saldo wallet FixKembalian", icon: Banknote, tone: "blue", page: "payout", action: "Buka dompet" },
    { title: "Mutasi tercatat", value: String(ledgerCount), note: "Catatan ledger wallet", icon: ArrowDownToLine, tone: "violet", page: "history", action: "Lihat mutasi" },
  ];

  return <section className="member-home-enhancements" aria-label="Ringkasan member">
    <div className="member-section-heading">
      <div><span className="eyebrow">WALLET OVERVIEW</span><h2>Ringkasan saldo</h2><p>Geser kartu untuk melihat detail. Ketuk kartu untuk membuka halaman terkait.</p></div>
      <span className="member-swipe-hint"><ArrowLeft size={14}/><ArrowRightLeft size={14}/><ArrowRight size={14}/> Geser</span>
    </div>
    <div className="member-summary-carousel" role="region" aria-label="Kartu ringkasan saldo yang dapat digeser">
      {cards.map(({ title, value, note, icon: Icon, tone, page, action }) =>
        <button className="member-summary-card" type="button" key={title} onClick={() => onNavigate(page)}>
          <span className="member-summary-top"><span>{title}</span><i className={"member-summary-icon " + tone}><Icon size={19}/></i></span>
          <strong>{value}</strong><small>{note}</small><span className="member-summary-action">{action}<ChevronRight size={14}/></span>
        </button>
      )}
    </div>
    <div className="member-section-heading member-services-heading">
      <div><span className="eyebrow">LAYANAN MEMBER</span><h2>Pilih layanan</h2><p>Akses dompet dan layanan digital dari satu tempat.</p></div>
    </div>
    <div className="member-service-grid">
      <button type="button" className="member-service-card" onClick={() => onNavigate("transfer")}>
        <i className="member-service-icon"><ArrowRightLeft size={21}/></i><span><b>Transfer</b><small>Antar pengguna</small></span><em>Segera</em>
      </button>
      <button type="button" className="member-service-card" onClick={() => onNavigate("payout")}>
        <i className="member-service-icon active"><Wallet size={21}/></i><span><b>Tarik saldo</b><small>Ajukan pencairan</small></span><ChevronRight size={17}/>
      </button>
      {[
        ["Paket data", "Isi ulang kuota"],
        ["Token PLN", "Listrik prabayar"],
        ["Pulsa", "Isi ulang pulsa"],
        ["Lainnya", "Layanan digital"],
      ].map(([name, note]) => <div className="member-service-card disabled" key={name} aria-disabled="true">
        <i className="member-service-icon muted"><Smartphone size={21}/></i><span><b>{name}</b><small>{note}</small></span><em>Segera</em>
      </div>)}
    </div>
  </section>;
}

type PayItem = { id: string; amount: number; method: string; account_name: string; account_number: string; status: string; created_at: string };
type ProfileProps = { name: string; email: string; payouts: PayItem[]; onSignOut: () => void };

export function MemberProfileCenter({ name, email, payouts, onSignOut }: ProfileProps) {
  const [section, setSection] = useState("menu");
  const latest = payouts[0];
  const money = (value: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(value || 0));
  const date = (value: string) => new Date(value).toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" });
  const status: Record<string, string> = { pending: "Menunggu", approved: "Diproses", paid: "Selesai", rejected: "Ditolak" };
  const method: Record<string, string> = { dana: "DANA", gopay: "GoPay", shopeepay: "ShopeePay", bank: "Transfer Bank" };
  const title: Record<string, string> = { bank: "Rekening pencairan", withdrawals: "Riwayat penarikan", help: "Bantuan & FAQ", terms: "Syarat & Ketentuan", privacy: "Kebijakan Privasi" };
  const items = [
    { id: "bank", label: "Rekening pencairan", note: "Detail penerima yang terakhir digunakan", icon: Banknote },
    { id: "withdrawals", label: "Riwayat penarikan", note: "Pantau status pencairan", icon: Wallet },
    { id: "help", label: "Bantuan / FAQ", note: "Jawaban untuk pertanyaan umum", icon: CircleHelp },
    { id: "terms", label: "Syarat & Ketentuan", note: "Ketentuan penggunaan layanan", icon: FileText },
    { id: "privacy", label: "Privasi", note: "Penggunaan dan perlindungan data", icon: LockKeyhole },
  ];
  return <div className="member-profile-center">
    {section === "menu" ? <>
      <div className="member-profile-identity"><div className="member-profile-avatar">{name.slice(0,1).toUpperCase()}</div><div><b>{name}</b><span>{email}</span><small>Member CuanBalik</small></div></div>
      <div className="member-profile-list">
        {items.map(({ id, label, note, icon: Icon }) => <button type="button" className="member-profile-item" key={id} onClick={() => setSection(id)}><i><Icon size={19}/></i><span><b>{label}</b><small>{note}</small></span><ChevronRight size={17}/></button>)}
      </div>
      <button className="member-profile-signout" type="button" onClick={onSignOut}><LogOut size={17}/> Keluar dari akun</button>
    </> : <>
      <button className="member-profile-back" type="button" onClick={() => setSection("menu")}><ArrowLeft size={16}/> Kembali ke Profil</button>
      <div className="member-profile-detail-head"><span className="eyebrow">PROFIL & PENGATURAN</span><h2>{title[section]}</h2></div>
      {section === "bank" && <div className="member-profile-info-card"><i><Banknote size={20}/></i><div><b>Rekening pencairan terakhir</b>{latest ? <><span>{method[latest.method] || latest.method}</span><strong>{latest.account_name}</strong><code>{latest.account_number}</code><small>Diambil dari riwayat penarikan {date(latest.created_at)}. Tampilan ini read-only.</small></> : <><span>Belum ada rekening tersimpan.</span><small>Informasi penerima akan tampil setelah ada pengajuan pencairan. Belum ada data rekening yang diubah.</small></>}</div></div>}
      {section === "withdrawals" && <div className="member-profile-history">{payouts.length ? payouts.map(item => <article key={item.id}><span><b>{money(item.amount)}</b><small>{method[item.method] || item.method} · {item.account_name} · {date(item.created_at)}</small></span><em>{status[item.status] || item.status}</em></article>) : <p>Belum ada riwayat penarikan.</p>}</div>}
      {section === "help" && <div className="member-profile-copy"><h3>Pertanyaan umum</h3><b>Bagaimana cashback masuk ke saldo?</b><p>Cashback akan tercatat setelah data transaksi diterima dan diverifikasi sesuai ketentuan FixKembalian.</p><b>Berapa minimum penarikan?</b><p>Minimum pengajuan yang ditampilkan saat ini adalah Rp25.000. Status pengajuan dapat dipantau pada Riwayat penarikan.</p><b>Bagaimana jika saldo atau mutasi tidak sesuai?</b><p>Hubungi bantuan resmi FixKembalian dengan referensi transaksi. Jangan membagikan password atau kode OTP.</p></div>}
      {section === "terms" && <div className="member-profile-copy"><h3>Ketentuan penggunaan</h3><p>Gunakan akun secara pribadi dan jaga kerahasiaan kredensial. Cashback mengikuti data transaksi dan proses validasi marketplace serta kebijakan FixKembalian.</p><p>Fitur yang berlabel Segera belum tersedia untuk transaksi. Pengajuan penarikan hanya dapat dilakukan melalui alur resmi yang disediakan aplikasi.</p><p>Informasi ini merupakan ringkasan UI; ketentuan resmi FixKembalian tetap menjadi acuan.</p></div>}
      {section === "privacy" && <div className="member-profile-copy"><h3>Penggunaan data</h3><p>Data profil, saldo, komisi, mutasi, dan penarikan ditampilkan dari akun FixKembalian yang sedang login sesuai izin akses yang berlaku.</p><p>Informasi rekening hanya digunakan untuk menampilkan detail penerima pada konteks pencairan. Jangan membagikan password, OTP, atau informasi login.</p><p>Untuk permintaan akses atau koreksi data, hubungi kanal bantuan resmi FixKembalian.</p></div>}
    </>}
  </div>;
}
