import { apiRequest, ApiError } from "@/lib/api/client";
import { envConfig } from "@/lib/config/envConfig";
import { asRec, pick, toList, toNum, toStr } from "@/lib/api/mappers";
import type {
  CardSchoolInfo,
  ClassCardsResult,
} from "@/lib/types/qrCardType";

// Endpoint kartu QR (Super Admin):
//   POST /rombels/{id}/qr-cards          tanpa body; sekelas; TIDAK idempoten
//   POST /qr-tokens/{student_id}/regenerate   satuan; QR lama langsung tidak berlaku
//   GET  /schools/{id}                   kecamatan dan kabupaten untuk kartu satuan
// Operasi menulis TIDAK boleh di-retry otomatis. qr_payload tidak boleh ke
// storage, URL, console, atau analitik.
export const CARD_TIMEOUT_MS = 60_000;

const guardMock = () => {
  if (envConfig.useMockApi)
    throw new ApiError(
      0,
      "mock_unsupported",
      "Kartu QR belum tersedia di mode demo. Gunakan backend uji.",
    );
};

const toRegion = (value: unknown): string | null => {
  const text = toStr(value).trim();
  return text ? text : null;
};

export const classLabelOf = (gradeLevel: unknown, rombelName: string): string => {
  const grade = toNum(gradeLevel);
  return grade >= 1 ? `Kelas ${grade} · ${rombelName}` : rombelName;
};

export const createClassCardsApi = async (
  rombelId: string,
): Promise<ClassCardsResult> => {
  guardMock();
  const { data } = await apiRequest<unknown>(`/rombels/${rombelId}/qr-cards`, {
    method: "POST",
    timeoutMs: CARD_TIMEOUT_MS,
  });
  const rec = asRec(data);
  const rombel = asRec(rec.rombel);
  const school = asRec(rec.school);
  const meta = asRec(rec.meta);
  const label = classLabelOf(rombel.grade_level, toStr(rombel.name));
  const cards = toList(rec.cards).map((card) => ({
    studentId: toStr(card.student_id),
    name: toStr(card.fullname),
    classLabel: label,
    qrPayload: toStr(card.qr_payload),
  }));
  return {
    school: {
      schoolName: toStr(school.name),
      kecamatan: toRegion(school.kecamatan),
      kabupaten: toRegion(school.kabupaten),
    },
    cards,
    total: toNum(meta.total, cards.length),
    skippedAlreadyIssued: toNum(meta.skipped_already_issued),
  };
};

export const regenerateCardApi = async (studentId: string): Promise<string> => {
  guardMock();
  const { data } = await apiRequest<unknown>(
    `/qr-tokens/${studentId}/regenerate`,
    { method: "POST", timeoutMs: CARD_TIMEOUT_MS },
  );
  return toStr(pick(data, "qr_payload"));
};

// Dibaca ulang setiap kali kartu satuan dibuat, supaya nilai terbaru terpakai.
export const getCardSchoolApi = async (
  schoolId: string,
): Promise<CardSchoolInfo> => {
  guardMock();
  const { data } = await apiRequest<unknown>(`/schools/${schoolId}`);
  const rec = asRec(data);
  return {
    schoolName: toStr(rec.name),
    kecamatan: toRegion(rec.kecamatan),
    kabupaten: toRegion(rec.kabupaten),
  };
};

// Galat tanpa respons (batas waktu atau jaringan putus) atau 5xx: untuk operasi
// yang tidak idempoten hasilnya TIDAK PASTI (token mungkin sudah dibuat).
export const isUncertainFailure = (error: unknown): boolean =>
  error instanceof ApiError
    ? error.code !== "mock_unsupported" &&
      (error.status === 0 || error.status >= 500)
    : error instanceof TypeError;

export const cardErrorMessage = (error: unknown): string => {
  if (isUncertainFailure(error))
    return "Hasil pembuatan kartu tidak pasti: respons tidak diterima, tetapi kartu mungkin sudah dibuat di server. Jangan ulangi dulu. Periksa lencana “Sudah pernah dibuat” di daftar siswa; kartu yang sudah dibuat hanya bisa dicetak ulang per siswa.";
  if (error instanceof ApiError) {
    if (error.status === 429)
      return "Terlalu banyak permintaan kartu (maksimal 5 per menit). Tunggu satu menit lalu coba lagi.";
    if (error.status === 403)
      return "Kartu tidak bisa dibuat untuk data ini (hanya siswa aktif yang bisa dibuatkan kartu).";
    return error.message;
  }
  return error instanceof Error ? error.message : "Terjadi kesalahan.";
};
