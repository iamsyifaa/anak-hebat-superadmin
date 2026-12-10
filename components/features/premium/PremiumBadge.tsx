import StatusBadge from "@/components/ui/Badge/StatusBadge";
import { formatJakartaDate, isPremiumActive } from "@/lib/utils/premiumDate";

interface Props {
  premiumUntil?: string | null;
  // Teks bila nilainya tidak diketahui (mis. daftar tidak memuat field ini).
  unknownLabel?: string;
}

// Menampilkan nilai premium_until TINGKAT itu sendiri. Siswa bisa premium dari
// tingkat lain (siswa, kelas, atau sekolah; salah satunya cukup), jadi
// "Tidak ada" di sini bukan berarti siswanya non-premium.
function PremiumBadge({ premiumUntil, unknownLabel = "-" }: Props) {
  if (premiumUntil === undefined) return <span>{unknownLabel}</span>;
  if (!premiumUntil)
    return <span className="text-xs italic text-slate-400">Belum diatur</span>;
  const active = isPremiumActive(premiumUntil);
  return (
    <div className="flex flex-col gap-1">
      <StatusBadge
        label={active ? "Premium aktif" : "Sudah berakhir"}
        tone={active ? "active" : "inactive"}
      />
      <span className="text-xs font-semibold text-slate-500">
        s.d. {formatJakartaDate(premiumUntil)}
      </span>
    </div>
  );
}

export default PremiumBadge;
