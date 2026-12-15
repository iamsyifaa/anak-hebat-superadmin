"use client";

import { useMemo, useState } from "react";
import { getErrorMessage } from "@/lib/api/client";
import {
  BULK_MAX,
  bulkStudentPremiumApi,
  setStudentPremiumApi,
} from "@/lib/api/premiumApi";
import EditModal from "@/components/ui/Modal/EditModal";
import DeleteModal from "@/components/ui/Modal/DeleteModal";
import OutlineButton from "@/components/ui/Button/OutlineButton";
import PrimaryButton from "@/components/ui/Button/PrimaryButton";
import ErrorAlert from "@/components/ui/Alert/ErrorAlert";
import { formatJakartaDate } from "@/lib/utils/premiumDate";
import AdminStudentList from "@/components/features/students/AdminStudentList";
import type { AdminStudent } from "@/lib/types/studentAdminType";
import PremiumUntilForm from "./PremiumUntilForm";

// Premium tingkat siswa, satu atau banyak sekaligus (maks 200 per permintaan,
// atomik: satu id tidak ada = 422 dan tidak ada yang berubah). Siswa dipilih
// dari daftar lintas sekolah (FE-ADMIN-001; filter sekolah, kelas, pencarian,
// Premium). Input ID dipertahankan sebagai jalur cadangan (tautan dari daftar
// pesanan, dan selama backend uji belum memuat FEAT-ADMIN-004).
interface Props {
  // ID awal (mis. dari daftar pesanan); hanya angka yang dipakai.
  initialIds?: string;
}

function StudentPremiumPanel({ initialIds = "" }: Props) {
  const [raw, setRaw] = useState(initialIds);
  // Pilihan dari daftar: id -> nama. Bertahan saat pindah halaman atau filter.
  const [picked, setPicked] = useState<Map<string, string>>(new Map());
  const [refreshKey, setRefreshKey] = useState(0);
  const [modal, setModal] = useState<"edit" | "revoke" | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);

  const { ids, invalid } = useMemo(() => {
    const tokens = raw.split(/[\s,;]+/).filter(Boolean);
    // Gabungan pilihan daftar dan ID yang diketik, tanpa duplikat.
    const valid = new Set<number>([...picked.keys()].map(Number));
    const bad: string[] = [];
    tokens.forEach((token) => {
      if (/^\d+$/.test(token)) valid.add(Number(token));
      else bad.push(token);
    });
    return { ids: [...valid], invalid: bad };
  }, [raw, picked]);

  const toggle = (student: AdminStudent) => {
    setResult(null);
    setPicked((current) => {
      const next = new Map(current);
      if (next.has(student.id)) next.delete(student.id);
      else next.set(student.id, student.name);
      return next;
    });
  };
  const selectMany = (students: AdminStudent[]) => {
    setResult(null);
    setPicked((current) => {
      const next = new Map(current);
      for (const student of students) {
        if (next.size >= BULK_MAX) break;
        next.set(student.id, student.name);
      }
      return next;
    });
  };

  const problem =
    invalid.length > 0
      ? `ID tidak valid: ${invalid.slice(0, 3).join(", ")}${invalid.length > 3 ? ", ..." : ""}`
      : ids.length > BULK_MAX
        ? `Maksimal ${BULK_MAX} siswa per permintaan (sekarang ${ids.length}).`
        : null;
  const canSubmit = ids.length >= 1 && !problem;

  const run = async (value: string | null) => {
    if (!canSubmit) return;
    setLoading(true);
    setError(null);
    try {
      if (ids.length === 1) {
        const res = await setStudentPremiumApi(String(ids[0]), value);
        setResult(
          res.isPremium
            ? `Siswa ${ids[0]}: premium sampai ${formatJakartaDate(res.effectivePremiumUntil)} (masa berlaku efektif dari semua tingkat).`
            : `Siswa ${ids[0]}: tersimpan, tetapi saat ini non-premium (tidak ada tingkat yang aktif).`,
        );
      } else {
        const { data } = await bulkStudentPremiumApi(ids, value);
        setResult(
          `${data.updated} siswa diperbarui, ${data.unchanged} tidak berubah.`,
        );
      }
      setModal(null);
      // Pilihan sudah terpakai; muat ulang daftar supaya status Premium baru tampil.
      setPicked(new Map());
      setRefreshKey((value) => value + 1);
    } catch (err) {
      setError(getErrorMessage(err, "Gagal menyimpan premium siswa."));
      setModal((current) => (current === "revoke" ? null : current));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <AdminStudentList
        refreshKey={refreshKey}
        selection={{
          selectedIds: new Set(picked.keys()),
          max: BULK_MAX,
          onToggle: toggle,
          onSelectMany: selectMany,
        }}
      />

      {picked.size > 0 && (
        <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">
          <p>
            Dipilih dari daftar ({picked.size}):{" "}
            {[...picked.values()].slice(0, 5).join(", ")}
            {picked.size > 5 ? `, dan ${picked.size - 5} lainnya` : ""}
          </p>
          <button
            type="button"
            onClick={() => setPicked(new Map())}
            className="mt-1 font-black text-[#203A5B] underline"
          >
            Kosongkan pilihan
          </button>
        </div>
      )}

      <details open={initialIds !== ""} className="rounded-xl border border-slate-200 px-3 py-2">
        <summary className="cursor-pointer text-xs font-black uppercase tracking-wider text-[#203A5B]">
          Tambah lewat ID siswa (cadangan)
        </summary>
        <label htmlFor="premium-student-ids" className="sr-only">
          ID siswa
        </label>
        <textarea
          id="premium-student-ids"
          value={raw}
          onChange={(event) => {
            setRaw(event.target.value);
            setResult(null);
          }}
          rows={3}
          placeholder="Pisahkan dengan koma, spasi, atau baris baru. Contoh: 101, 102, 103"
          className="mt-2 w-full rounded-xl border-2 border-slate-200 bg-white px-3.5 py-3 text-sm font-semibold text-[#203A5B] outline-none transition-all placeholder:text-slate-400 focus:border-[#203A5B] focus:ring-4 focus:ring-[#203A5B]/20"
        />
      </details>
      <p
        className={`text-xs font-semibold ${problem ? "text-rose-600" : "text-slate-500"}`}
      >
        {problem ?? `Total ${ids.length} siswa akan diubah (1 sampai ${BULK_MAX}).`}
      </p>

      {error && modal === null && (
        <ErrorAlert message={error} onClose={() => setError(null)} />
      )}
      {result && (
        <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700">
          {result}
        </p>
      )}

      <div className="flex gap-3">
        <PrimaryButton
          label="Atur Premium"
          fullWidth={false}
          disabled={!canSubmit}
          onClick={() => {
            setError(null);
            setModal("edit");
          }}
        />
        <div className="w-40">
          <OutlineButton
            label="Cabut"
            disabled={!canSubmit}
            onClick={() => {
              setError(null);
              setModal("revoke");
            }}
          />
        </div>
      </div>

      {modal === "edit" && (
        <EditModal
          title={`Premium ${ids.length} siswa`}
          onClose={() => setModal(null)}
        >
          <PremiumUntilForm
            loading={loading}
            error={error}
            onDismissError={() => setError(null)}
            onSubmit={(value) => void run(value)}
          />
        </EditModal>
      )}
      {modal === "revoke" && (
        <DeleteModal
          title="Cabut premium siswa?"
          description={`Premium tingkat siswa untuk ${ids.length} siswa dihapus. Mereka tetap premium bila tingkat kelas atau sekolahnya masih aktif.`}
          loading={loading}
          onClose={() => setModal(null)}
          onConfirm={() => void run(null)}
        />
      )}
    </div>
  );
}

export default StudentPremiumPanel;
