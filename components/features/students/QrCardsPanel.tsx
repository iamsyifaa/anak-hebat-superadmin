"use client";

import { useEffect, useRef, useState } from "react";
import { getErrorMessage, isRateLimited } from "@/lib/api/client";
import { getSchoolOptionsApi, getSchoolRombelsApi } from "@/lib/api/premiumApi";
import {
  cardErrorMessage,
  classLabelOf,
  createClassCardsApi,
  getCardSchoolApi,
  isUncertainFailure,
  regenerateCardApi,
} from "@/lib/api/qrCardApi";
import type { PremiumRombel } from "@/lib/types/premiumType";
import type { AdminStudent } from "@/lib/types/studentAdminType";
import type { CardSchoolInfo, PrintableCard } from "@/lib/types/qrCardType";
import { formatJakartaDate } from "@/lib/utils/premiumDate";
import MainSelect from "@/components/ui/Select/MainSelect";
import PrimaryButton from "@/components/ui/Button/PrimaryButton";
import ErrorAlert from "@/components/ui/Alert/ErrorAlert";
import DeleteModal from "@/components/ui/Modal/DeleteModal";
import AdminStudentList from "./AdminStudentList";
import QrPrintModal from "./QrPrintModal";

// FE-ADMIN-003: kartu QR oleh Super Admin.
//  - Sekelas: POST /rombels/{id}/qr-cards (hanya siswa aktif yang BELUM punya QR;
//    tahun ajaran aktif). TIDAK idempoten: tanpa retry otomatis, satu klik satu
//    permintaan, throttle 5 per menit (429).
//  - Satuan: POST /qr-tokens/{student_id}/regenerate (hanya siswa aktif; QR
//    lama langsung tidak berlaku). Tidak ada "cetak ulang semua".
// qr_payload (kunci masuk siswa) hanya disimpan di memori halaman.
const COOLDOWN_MS = 60_000;

interface PrintState {
  items: PrintableCard[];
  school: CardSchoolInfo;
}

interface RombelState {
  schoolId: string;
  rows: PremiumRombel[];
}

function QrCardsPanel() {
  const [schools, setSchools] = useState<{ id: string; name: string }[]>([]);
  const [schoolId, setSchoolId] = useState("");
  const [rombelId, setRombelId] = useState("");
  const [rombels, setRombels] = useState<RombelState | null>(null);
  const [reload, setReload] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const [busyKind, setBusyKind] = useState<"class" | "one" | null>(null);
  const busy = busyKind !== null;
  const working = useRef(false);
  const [confirmClass, setConfirmClass] = useState(false);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(0);

  const [target, setTarget] = useState<AdminStudent | null>(null);
  const [understood, setUnderstood] = useState(false);
  const [listRefresh, setListRefresh] = useState(0);

  const [print, setPrint] = useState<PrintState | null>(null);

  // Kartu tidak boleh bertahan di memori halaman yang dipulihkan lewat Back.
  useEffect(() => {
    const clear = () => setPrint(null);
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) clear();
    };
    window.addEventListener("pagehide", clear);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("pagehide", clear);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  useEffect(() => {
    if (!cooldownUntil) return;
    const timer = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= cooldownUntil) setCooldownUntil(0);
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownUntil]);
  const cooldownLeft = cooldownUntil
    ? Math.max(0, Math.ceil((cooldownUntil - now) / 1000))
    : 0;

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
  }, [schoolId, reload]);

  const loadingRombels = Boolean(schoolId) && rombels?.schoolId !== schoolId;
  const rows = rombels?.schoolId === schoolId ? rombels.rows : [];
  const rombel = rows.find((row) => row.id === rombelId);
  const pending = rombel?.qrPendingCount;

  const guarded = async (kind: "class" | "one", job: () => Promise<void>) => {
    if (working.current) return;
    working.current = true;
    setBusyKind(kind);
    setError(null);
    setInfo(null);
    try {
      await job();
    } finally {
      working.current = false;
      setBusyKind(null);
    }
  };

  const createClassCards = () =>
    guarded("class", async () => {
      if (!rombel) return;
      setConfirmClass(false);
      try {
        const result = await createClassCardsApi(rombel.id);
        if (result.cards.length === 0) {
          setInfo(
            result.skippedAlreadyIssued > 0
              ? `Tidak ada kartu baru: ${result.skippedAlreadyIssued} siswa aktif sudah pernah dibuatkan kartu. Kartu yang sudah dibuat hanya bisa dicetak ulang per siswa (lihat Kartu satuan di bawah).`
              : "Tidak ada kartu baru: kelas ini tidak punya siswa aktif yang belum dibuatkan kartu, atau kelasnya bukan dari tahun ajaran aktif."
          );
        } else {
          setPrint({ items: result.cards, school: result.school });
          if (result.skippedAlreadyIssued > 0)
            setInfo(
              `${result.skippedAlreadyIssued} siswa dilewati karena sudah pernah dibuatkan kartu.`,
            );
        }
        setReload((value) => value + 1);
        setListRefresh((value) => value + 1);
      } catch (err) {
        setError(cardErrorMessage(err));
        if (isRateLimited(err)) {
          const current = Date.now();
          setNow(current);
          setCooldownUntil(current + COOLDOWN_MS);
        }
        // Hasil tidak pasti: muat ulang jumlah kartu yang belum dibuat.
        if (isUncertainFailure(err)) {
          setReload((value) => value + 1);
          setListRefresh((value) => value + 1);
        }
      }
    });

  const regenerateOne = () =>
    guarded("one", async () => {
      const student = target;
      if (!student || !student.rombel) return;
      setTarget(null);
      setUnderstood(false);
      try {
        // Data sekolah dibaca ulang dulu (nilai terbaru); bila gagal, belum ada
        // token yang dibuat.
        const school = await getCardSchoolApi(student.schoolId);
        const qrPayload = await regenerateCardApi(student.id);
        if (!qrPayload) throw new Error("Respons tidak memuat kode QR.");
        setPrint({
          school,
          items: [
            {
              studentId: student.id,
              name: student.name,
              classLabel: classLabelOf(
                student.rombel.gradeLevel,
                student.rombel.name,
              ),
              qrPayload,
            },
          ],
        });
        setListRefresh((value) => value + 1);
      } catch (err) {
        setError(cardErrorMessage(err));
        if (isUncertainFailure(err)) setListRefresh((value) => value + 1);
      }
    });

  const alreadyIssued = Boolean(target?.qrRegeneratedAt);

  return (
    <div className="space-y-8">
      {error && <ErrorAlert message={error} onClose={() => setError(null)} />}
      {info && (
        <p className="rounded-xl bg-sky-50 px-3 py-2 text-sm font-semibold text-sky-800">
          {info}
        </p>
      )}

      <section className="max-w-2xl space-y-4">
        <div>
          <h3 className="text-base font-black text-[#203A5B]">Kartu sekelas</h3>
          <p className="mt-1 text-sm font-semibold text-slate-500">
            Membuat kartu untuk siswa aktif yang belum pernah punya kartu, pada
            kelas tahun ajaran aktif. Pembuatan hanya bisa dilakukan sekali per
            siswa; kartu yang sudah pernah dibuat hanya bisa dicetak ulang per
            siswa.
          </p>
        </div>

        <MainSelect
          id="qr-school"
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
            setRombelId("");
          }}
        />
        <MainSelect
          id="qr-rombel"
          name="rombel"
          label="Kelas (tahun ajaran aktif)"
          value={rombelId}
          options={[
            {
              label: loadingRombels
                ? "Memuat kelas..."
                : rows.length
                  ? "Pilih kelas"
                  : "Tidak ada kelas pada tahun ajaran aktif",
              value: "",
            },
            ...rows.map((row) => ({
              label: `Kelas ${row.gradeLevel} · ${row.name}`,
              value: row.id,
            })),
          ]}
          onChange={(event) => setRombelId(event.target.value)}
        />

        {rombel && (
          <dl className="grid grid-cols-3 gap-3 rounded-2xl bg-slate-50 p-3 text-xs">
            <div>
              <dt className="font-black uppercase tracking-wide text-slate-400">
                Siswa
              </dt>
              <dd className="mt-0.5 text-base font-black text-[#203A5B]">
                {rombel.studentCount ?? "-"}
              </dd>
            </div>
            <div>
              <dt className="font-black uppercase tracking-wide text-slate-400">
                Belum punya kartu
              </dt>
              <dd className="mt-0.5 text-base font-black text-[#203A5B]">
                {pending ?? "-"}
              </dd>
            </div>
            <div>
              <dt className="font-black uppercase tracking-wide text-slate-400">
                Wali kelas
              </dt>
              <dd className="mt-0.5 text-sm font-bold text-[#203A5B]">
                {rombel.waliKelas?.length ? rombel.waliKelas.join(", ") : "-"}
              </dd>
            </div>
          </dl>
        )}

        {rombel && pending === 0 && (
          <p className="text-xs font-semibold text-slate-500">
            Semua siswa aktif di kelas ini sudah pernah dibuatkan kartu. Untuk
            mencetak ulang, pakai Kartu satuan di bawah.
          </p>
        )}

        <PrimaryButton
          label={
            cooldownLeft > 0
              ? `Tunggu ${cooldownLeft} detik`
              : "Buat kartu sekelas"
          }
          fullWidth={false}
          loading={busyKind === "class"}
          disabled={!rombel || pending === 0 || busy || cooldownLeft > 0}
          onClick={() => setConfirmClass(true)}
        />
      </section>

      <section className="space-y-3">
        <div>
          <h3 className="text-base font-black text-[#203A5B]">Kartu satuan</h3>
          <p className="mt-1 text-sm font-semibold text-slate-500">
            Untuk QR yang hilang atau siswa baru. Satu siswa per permintaan. QR
            lama siswa itu langsung tidak berlaku. Hanya siswa berstatus aktif.
          </p>
        </div>
        <AdminStudentList
          refreshKey={listRefresh}
          renderAction={(student) => {
            const reason =
              student.status !== "active"
                ? "Siswa tidak aktif"
                : !student.rombel
                  ? "Belum punya kelas aktif"
                  : null;
            return reason ? (
              <span className="text-xs italic text-slate-400">{reason}</span>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setUnderstood(false);
                  setTarget(student);
                }}
                className="rounded-xl border-2 border-[#D7EFFF] px-3 py-1.5 text-xs font-black text-[#203A5B] hover:bg-[#D7EFFF]/40 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Buat kartu
              </button>
            );
          }}
        />
      </section>

      {confirmClass && rombel && (
        <DeleteModal
          title="Buat kartu sekelas?"
          description={`Kartu dibuat untuk ${pending ?? "semua"} siswa aktif di kelas ${rombel.name} yang belum punya kartu. Setelah dibuat, kartu tidak bisa dibuat lagi dengan cara ini. Jangan tutup atau muat ulang halaman sampai kartu tampil.`}
          loading={busy}
          onClose={() => setConfirmClass(false)}
          onConfirm={() => void createClassCards()}
        />
      )}

      {target && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-[#203A5B]">
              Buat kartu {target.name}?
            </h3>
            <p className="mt-2 text-sm text-gray-500">
              QR lama siswa ini langsung tidak berlaku, dan kartu lama tidak
              bisa dipakai masuk lagi.
            </p>
            {alreadyIssued && (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800">
                <p>
                  Siswa ini sudah pernah dibuatkan kartu
                  {target.qrRegeneratedAt
                    ? ` (${formatJakartaDate(target.qrRegeneratedAt)})`
                    : ""}
                  . Pastikan kartu lama memang hilang atau tidak dipakai lagi.
                </p>
                <label className="mt-2 flex cursor-pointer items-start gap-2">
                  <input
                    type="checkbox"
                    checked={understood}
                    onChange={(event) => setUnderstood(event.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#203A5B]"
                  />
                  <span>Saya mengerti QR lama akan berhenti berlaku.</span>
                </label>
              </div>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setTarget(null)}
                className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busy || (alreadyIssued && !understood)}
                onClick={() => void regenerateOne()}
                className="rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {busy ? "Memproses..." : "Ya, buat kartu"}
              </button>
            </div>
          </div>
        </div>
      )}

      {print && (
        <QrPrintModal
          items={print.items}
          school={print.school}
          onClose={() => setPrint(null)}
          onClear={() => setPrint(null)}
        />
      )}
    </div>
  );
}

export default QrCardsPanel;
