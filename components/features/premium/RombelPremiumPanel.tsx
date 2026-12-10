"use client";

import { useEffect, useState } from "react";
import DataTable from "react-data-table-component";
import { getErrorMessage } from "@/lib/api/client";
import { getSchoolRombelsApi, setRombelPremiumApi } from "@/lib/api/premiumApi";
import type { PremiumRombel } from "@/lib/types/premiumType";
import EditModal from "@/components/ui/Modal/EditModal";
import DeleteModal from "@/components/ui/Modal/DeleteModal";
import SuccessModal from "@/components/ui/Modal/SuccessModal";
import ErrorAlert from "@/components/ui/Alert/ErrorAlert";
import PremiumBadge from "./PremiumBadge";
import PremiumUntilForm from "./PremiumUntilForm";

interface Props {
  schoolId: string;
}

// Premium tingkat kelas (rombel). Daftar rombel memakai tahun ajaran aktif
// sekolah (bawaan backend); rombel dibuat per tahun ajaran.
function RombelPremiumPanel({ schoolId }: Props) {
  const [rombels, setRombels] = useState<PremiumRombel[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [target, setTarget] = useState<PremiumRombel | null>(null);
  const [modal, setModal] = useState<"edit" | "revoke" | "success" | null>(
    null,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Panel dipasang ulang (key) tiap ganti sekolah, jadi cukup memuat sekali.
  useEffect(() => {
    let cancelled = false;
    getSchoolRombelsApi(schoolId)
      .then((rows) => {
        if (!cancelled) setRombels(rows);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Gagal memuat daftar kelas."));
      })
      .finally(() => {
        if (!cancelled) setLoadingList(false);
      });
    return () => {
      cancelled = true;
    };
  }, [schoolId]);

  const save = async (value: string | null) => {
    if (!target) return;
    setSaving(true);
    setError(null);
    try {
      const result = await setRombelPremiumApi(target.id, value);
      setRombels((rows) =>
        rows.map((row) =>
          row.id === target.id
            ? { ...row, premiumUntil: result.premiumUntil }
            : row,
        ),
      );
      setModal("success");
    } catch (err) {
      setError(getErrorMessage(err, "Gagal menyimpan premium kelas."));
      setModal((current) => (current === "revoke" ? null : current));
    } finally {
      setSaving(false);
    }
  };

  const open = (row: PremiumRombel, next: "edit" | "revoke") => {
    setTarget(row);
    setError(null);
    setModal(next);
  };

  const columns = [
    { name: "Kelas", selector: (row: PremiumRombel) => row.name, sortable: true },
    {
      name: "Tingkat",
      selector: (row: PremiumRombel) => row.gradeLevel,
      width: "100px",
    },
    {
      name: "Premium kelas",
      cell: (row: PremiumRombel) => (
        <PremiumBadge premiumUntil={row.premiumUntil} />
      ),
    },
    {
      name: "Aksi",
      cell: (row: PremiumRombel) => (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => open(row, "edit")}
            className="rounded-lg bg-[#203A5B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#162d47]"
          >
            Atur
          </button>
          <button
            type="button"
            onClick={() => open(row, "revoke")}
            disabled={!row.premiumUntil}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
          >
            Cabut
          </button>
        </div>
      ),
      width: "170px",
    },
  ];

  return (
    <div className="space-y-3">
      {error && modal === null && (
        <ErrorAlert message={error} onClose={() => setError(null)} />
      )}
      <DataTable
        columns={columns}
        data={rombels}
        progressPending={loadingList}
        noDataComponent={
          <p className="py-6 text-sm font-semibold text-slate-400">
            Tidak ada kelas pada tahun ajaran aktif sekolah ini.
          </p>
        }
      />

      {modal === "edit" && target && (
        <EditModal
          title={`Premium kelas ${target.name}`}
          onClose={() => setModal(null)}
        >
          <PremiumUntilForm
            current={target.premiumUntil}
            loading={saving}
            error={error}
            onDismissError={() => setError(null)}
            onSubmit={(value) => void save(value)}
          />
        </EditModal>
      )}
      {modal === "revoke" && target && (
        <DeleteModal
          title="Cabut premium kelas?"
          description={`Premium tingkat kelas untuk ${target.name} dihapus. Siswa tetap premium bila tingkat siswa atau sekolahnya masih aktif.`}
          loading={saving}
          onClose={() => setModal(null)}
          onConfirm={() => void save(null)}
        />
      )}
      {modal === "success" && (
        <SuccessModal
          description="Premium kelas berhasil disimpan."
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}

export default RombelPremiumPanel;
