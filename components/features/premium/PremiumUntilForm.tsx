"use client";

import { SyntheticEvent, useState } from "react";
import TextInput from "@/components/ui/Input/TextInput";
import PrimaryButton from "@/components/ui/Button/PrimaryButton";
import ErrorAlert from "@/components/ui/Alert/ErrorAlert";
import {
  addFromTodayJakarta,
  endOfDayJakartaIso,
  formatJakartaDate,
  todayJakartaKey,
  toJakartaDateKey,
} from "@/lib/utils/premiumDate";

interface Props {
  // Nilai premium_until saat ini (bila diketahui), untuk mengisi tanggal awal.
  current?: string | null;
  loading: boolean;
  error: string | null;
  onDismissError: () => void;
  onSubmit: (premiumUntil: string) => void;
}

// Pilih masa berlaku: bulanan / tahunan (dihitung dari hari ini) atau tanggal
// bebas. Nilai yang dikirim MENGGANTIKAN masa berlaku sebelumnya (penetapan
// nilai, bukan menambah durasi). Tanggal lewat diterima backend (efeknya
// non-premium), jadi hanya diberi peringatan.
function PremiumUntilForm({
  current,
  loading,
  error,
  onDismissError,
  onSubmit,
}: Props) {
  const [date, setDate] = useState(toJakartaDateKey(current));
  const isPast = Boolean(date) && date < todayJakartaKey();

  const handleSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (!date) return;
    onSubmit(endOfDayJakartaIso(date));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <ErrorAlert message={error} onClose={onDismissError} />}

      <div>
        <p className="text-[10px] font-black uppercase tracking-wider text-[#203A5B] sm:text-xs">
          Pilih cepat (dihitung dari hari ini)
        </p>
        <div className="mt-2 flex gap-2">
          {(
            [
              ["monthly", "Bulanan (+1 bulan)"],
              ["yearly", "Tahunan (+1 tahun)"],
            ] as const
          ).map(([kind, label]) => (
            <button
              key={kind}
              type="button"
              onClick={() => setDate(addFromTodayJakarta(kind))}
              className="flex-1 rounded-xl border-2 border-[#D7EFFF] bg-white px-3 py-2.5 text-xs font-black text-[#203A5B] hover:bg-[#D7EFFF]/40"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <TextInput
        id="premium-until-date"
        name="premium_until"
        type="date"
        label="Premium berlaku sampai"
        value={date}
        onChange={(event) => setDate(event.target.value)}
        hint={`Berlaku sampai akhir hari itu (zona Asia/Jakarta). ${
          current
            ? `Saat ini: ${formatJakartaDate(current)}. `
            : ""
        }Tanggal ini menggantikan masa berlaku sebelumnya, bukan menambah.`}
      />

      {isPast && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700">
          Tanggal ini sudah lewat, jadi hasilnya non-premium. Untuk mencabut
          premium, gunakan tombol Cabut.
        </p>
      )}

      <PrimaryButton
        type="submit"
        loading={loading}
        disabled={!date}
        label="Simpan Premium"
      />
    </form>
  );
}

export default PremiumUntilForm;
