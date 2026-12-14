"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import MainCard from "@/components/ui/Card/MainCard";
import MainSelect from "@/components/ui/Select/MainSelect";
import ErrorAlert from "@/components/ui/Alert/ErrorAlert";
import { getErrorMessage } from "@/lib/api/client";
import { getSchoolOptionsApi } from "@/lib/api/premiumApi";
import type { PremiumLevel } from "@/lib/types/premiumType";
import SchoolPremiumPanel from "./SchoolPremiumPanel";
import RombelPremiumPanel from "./RombelPremiumPanel";
import StudentPremiumPanel from "./StudentPremiumPanel";

const TABS: { id: PremiumLevel; label: string }[] = [
  { id: "school", label: "Sekolah" },
  { id: "rombel", label: "Kelas" },
  { id: "student", label: "Siswa" },
];

// Siswa premium bila SALAH SATU tingkat (siswa, kelas, sekolah) masih aktif.
// Premium kelas berlaku untuk rombel pada tahun ajarannya.
function PremiumManager() {
  // Dari daftar pesanan (refund manual): /premium?tab=student&student_id=ID.
  const params = useSearchParams();
  const initialStudentId = params.get("student_id") ?? "";
  const [tab, setTab] = useState<PremiumLevel>(
    params.get("tab") === "student" ? "student" : "school",
  );
  const [schools, setSchools] = useState<
    { id: string; name: string; premiumUntil: string | null }[]
  >([]);
  const [schoolId, setSchoolId] = useState("");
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

  const school = schools.find((item) => item.id === schoolId);

  return (
    <MainCard>
      <div className="space-y-5">
        <p className="text-sm font-semibold text-slate-500">
          Siswa mendapat premium bila salah satu dari tiga tingkat (siswa, kelas,
          sekolah) masih aktif. Tanggal yang disimpan menggantikan masa berlaku
          sebelumnya di tingkat itu.
        </p>

        {error && <ErrorAlert message={error} onClose={() => setError(null)} />}

        <div className="flex gap-2 rounded-2xl bg-slate-100 p-1">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex-1 rounded-xl px-3 py-2 text-sm font-black transition ${
                tab === item.id
                  ? "bg-white text-[#203A5B] shadow-sm"
                  : "text-slate-500 hover:text-[#203A5B]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab !== "student" && (
          <MainSelect
            id="premium-school"
            name="school"
            label="Sekolah"
            value={schoolId}
            options={
              schools.length
                ? schools.map((item) => ({ label: item.name, value: item.id }))
                : [{ label: "Memuat sekolah...", value: "" }]
            }
            onChange={(event) => setSchoolId(event.target.value)}
          />
        )}

        {tab === "school" && school && (
          <SchoolPremiumPanel key={school.id} school={school} />
        )}
        {tab === "rombel" && schoolId && (
          <RombelPremiumPanel key={schoolId} schoolId={schoolId} />
        )}
        {tab === "student" && (
          <StudentPremiumPanel initialIds={initialStudentId} />
        )}
      </div>
    </MainCard>
  );
}

export default PremiumManager;
