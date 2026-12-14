"use client";

import { useEffect, useState } from "react";
import MainSelect from "@/components/ui/Select/MainSelect";
import ErrorAlert from "@/components/ui/Alert/ErrorAlert";
import { getErrorMessage } from "@/lib/api/client";
import { getSchoolOptionsApi, getSchoolRombelsApi } from "@/lib/api/premiumApi";
import type { PremiumRombel } from "@/lib/types/premiumType";

interface Props {
  rombelId: string;
  onChange: (rombelId: string) => void;
}

interface RombelState {
  schoolId: string;
  rows: PremiumRombel[];
}

// Pilih sekolah, lalu rombel pada tahun ajaran aktif sekolah itu
// (GET /schools/{id}/rombels memakai tahun ajaran aktif bila tidak ada filter).
function RombelPicker({ rombelId, onChange }: Props) {
  const [schools, setSchools] = useState<{ id: string; name: string }[]>([]);
  const [schoolId, setSchoolId] = useState("");
  const [rombels, setRombels] = useState<RombelState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getSchoolOptionsApi()
      .then((rows) => {
        if (cancelled) return;
        setSchools(rows);
        setSchoolId((current) => current || rows[0]?.id || "");
      })
      .catch((err) => {
        if (!cancelled)
          setError(getErrorMessage(err, "Gagal memuat daftar sekolah."));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!schoolId) return;
    let cancelled = false;
    getSchoolRombelsApi(schoolId)
      .then((rows) => {
        if (!cancelled) setRombels({ schoolId, rows });
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, "Gagal memuat daftar kelas."));
          setRombels({ schoolId, rows: [] });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [schoolId]);

  const loading = Boolean(schoolId) && rombels?.schoolId !== schoolId;
  const rows = rombels?.schoolId === schoolId ? rombels.rows : [];

  return (
    <div className="space-y-3">
      {error && <ErrorAlert message={error} onClose={() => setError(null)} />}
      <MainSelect
        id="student-school"
        name="school"
        label="Sekolah"
        value={schoolId}
        options={
          schools.length
            ? schools.map((item) => ({ label: item.name, value: item.id }))
            : [{ label: "Memuat sekolah...", value: "" }]
        }
        onChange={(event) => {
          setSchoolId(event.target.value);
          // Rombel milik sekolah lain tidak boleh terbawa.
          onChange("");
        }}
      />
      <MainSelect
        id="student-rombel"
        name="rombel"
        label="Kelas (tahun ajaran aktif)"
        value={rombelId}
        options={[
          {
            label: loading
              ? "Memuat kelas..."
              : rows.length
                ? "Pilih kelas"
                : "Tidak ada kelas pada tahun ajaran aktif",
            value: "",
          },
          ...rows.map((row) => ({
            label: `${row.name} (tingkat ${row.gradeLevel})`,
            value: row.id,
          })),
        ]}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

export default RombelPicker;
