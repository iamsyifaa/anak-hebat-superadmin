"use client";

import { useState } from "react";
import { getErrorMessage } from "@/lib/api/client";
import { setSchoolPremiumApi } from "@/lib/api/premiumApi";
import EditModal from "@/components/ui/Modal/EditModal";
import DeleteModal from "@/components/ui/Modal/DeleteModal";
import SuccessModal from "@/components/ui/Modal/SuccessModal";
import OutlineButton from "@/components/ui/Button/OutlineButton";
import PrimaryButton from "@/components/ui/Button/PrimaryButton";
import ErrorAlert from "@/components/ui/Alert/ErrorAlert";
import PremiumBadge from "./PremiumBadge";
import PremiumUntilForm from "./PremiumUntilForm";

interface Props {
  school: { id: string; name: string; premiumUntil: string | null };
}

// Premium tingkat sekolah: berlaku untuk semua siswa sekolah ini.
function SchoolPremiumPanel({ school }: Props) {
  // Nilai terakhir yang diketahui: dari daftar sekolah (bila memuatnya) atau
  // dari hasil simpan di sesi ini.
  const [until, setUntil] = useState<string | null | undefined>(
    school.premiumUntil ?? undefined,
  );
  const [modal, setModal] = useState<"edit" | "revoke" | "success" | null>(
    null,
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (value: string | null) => {
    setLoading(true);
    setError(null);
    try {
      const result = await setSchoolPremiumApi(school.id, value);
      setUntil(result.premiumUntil);
      setModal("success");
    } catch (err) {
      setError(getErrorMessage(err, "Gagal menyimpan premium sekolah."));
      // Modal konfirmasi tidak menampilkan galat: tutup supaya pesannya terlihat.
      setModal((current) => (current === "revoke" ? null : current));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 p-4">
        <div>
          <p className="text-sm font-black text-[#203A5B]">{school.name}</p>
          <p className="mt-0.5 text-xs font-semibold text-slate-500">
            Premium untuk seluruh siswa sekolah ini
          </p>
        </div>
        <PremiumBadge
          premiumUntil={until}
          unknownLabel="Belum diketahui (tidak dimuat daftar sekolah)"
        />
      </div>

      {error && modal === null && (
        <ErrorAlert message={error} onClose={() => setError(null)} />
      )}

      <div className="flex gap-3">
        <PrimaryButton
          label="Atur Premium"
          fullWidth={false}
          onClick={() => {
            setError(null);
            setModal("edit");
          }}
        />
        <div className="w-40">
          <OutlineButton
            label="Cabut"
            onClick={() => {
              setError(null);
              setModal("revoke");
            }}
          />
        </div>
      </div>

      {modal === "edit" && (
        <EditModal
          title={`Premium ${school.name}`}
          onClose={() => setModal(null)}
        >
          <PremiumUntilForm
            current={until}
            loading={loading}
            error={error}
            onDismissError={() => setError(null)}
            onSubmit={(value) => void save(value)}
          />
        </EditModal>
      )}
      {modal === "revoke" && (
        <DeleteModal
          title="Cabut premium sekolah?"
          description={`Premium tingkat sekolah untuk ${school.name} dihapus. Siswa tetap premium bila tingkat kelas atau siswanya masih aktif.`}
          loading={loading}
          onClose={() => setModal(null)}
          onConfirm={() => void save(null)}
        />
      )}
      {modal === "success" && (
        <SuccessModal
          description="Premium sekolah berhasil disimpan."
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}

export default SchoolPremiumPanel;
