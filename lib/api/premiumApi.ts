import { apiRequest, ApiError, type ApiResult } from "@/lib/api/client";
import { envConfig } from "@/lib/config/envConfig";
import { asRec, pick, toList, toNum, toStr } from "@/lib/api/mappers";
import type {
  BulkPremiumResult,
  PremiumRombel,
  StudentPremiumResult,
} from "@/lib/types/premiumType";

// Endpoint premium (khusus Super Admin, kontrak DRAF Tugas FE v1.7):
//   PATCH /students/{id}/premium      -> {student_id, premium_until, is_premium, effective_premium_until}
//   PATCH /rombels/{id}/premium       -> {rombel_id, premium_until}
//   PATCH /schools/{id}/premium       -> {school_id, premium_until}
//   POST  /students/premium/bulk      -> {updated, unchanged}; body {student_ids (1-200), premium_until}
//   GET   /schools/{school_id}/rombels?academic_year_id&page&per_page
// Body {"premium_until": ISO 8601 atau null}: PENETAPAN nilai (bukan menambah
// durasi). Masa lalu diterima (efeknya non-premium). Format salah = 422.
export const BULK_MAX = 200;

const guardMock = () => {
  if (envConfig.useMockApi)
    throw new ApiError(
      0,
      "mock_unsupported",
      "Kelola premium belum tersedia di mode demo. Gunakan backend uji.",
    );
};

const toUntil = (value: unknown): string | null => {
  const text = toStr(value);
  return text ? text : null;
};

export const getSchoolOptionsApi = async (): Promise<
  { id: string; name: string; premiumUntil: string | null }[]
> => {
  guardMock();
  const rows: Record<string, unknown>[] = [];
  for (let page = 1; page <= 20; page += 1) {
    const { data, meta } = await apiRequest<unknown>("/schools", {
      query: { page, per_page: 100 },
    });
    rows.push(...toList(data));
    if (!meta?.total_pages || page >= meta.total_pages) break;
  }
  return rows.map((row) => ({
    id: toStr(row.id),
    name: toStr(row.name),
    // Hanya bila GET /schools memuatnya; kalau tidak ada = null (tidak diketahui).
    premiumUntil: toUntil(pick(row, "premium_until")),
  }));
};

export const getSchoolRombelsApi = async (
  schoolId: string,
  academicYearId?: string,
): Promise<PremiumRombel[]> => {
  guardMock();
  const rows: Record<string, unknown>[] = [];
  for (let page = 1; page <= 20; page += 1) {
    const { data, meta } = await apiRequest<unknown>(
      `/schools/${schoolId}/rombels`,
      { query: { page, per_page: 100, academic_year_id: academicYearId } },
    );
    rows.push(...toList(data));
    if (!meta?.total_pages || page >= meta.total_pages) break;
  }
  return rows.map((row) => ({
    id: toStr(row.id),
    name: toStr(row.name),
    gradeLevel: toStr(row.grade_level),
    academicYearId: toStr(row.academic_year_id),
    premiumUntil: toUntil(row.premium_until),
    studentCount:
      row.student_count === undefined ? undefined : toNum(row.student_count),
    qrPendingCount:
      row.qr_pending_count === undefined ? undefined : toNum(row.qr_pending_count),
    // Bentuk item wali_kelas tidak tertulis di kontrak: baca nama bila ada,
    // jangan menebak field lain.
    waliKelas: Array.isArray(row.wali_kelas)
      ? row.wali_kelas
          .map((guru) =>
            typeof guru === "string" ? guru : toStr(pick(guru, "name", "fullname")),
          )
          .filter(Boolean)
      : undefined,
  }));
};

export const setSchoolPremiumApi = async (
  schoolId: string,
  premiumUntil: string | null,
): Promise<{ premiumUntil: string | null }> => {
  guardMock();
  const { data } = await apiRequest<unknown>(`/schools/${schoolId}/premium`, {
    method: "PATCH",
    body: { premium_until: premiumUntil },
  });
  return { premiumUntil: toUntil(asRec(data).premium_until) };
};

export const setRombelPremiumApi = async (
  rombelId: string,
  premiumUntil: string | null,
): Promise<{ premiumUntil: string | null }> => {
  guardMock();
  const { data } = await apiRequest<unknown>(`/rombels/${rombelId}/premium`, {
    method: "PATCH",
    body: { premium_until: premiumUntil },
  });
  return { premiumUntil: toUntil(asRec(data).premium_until) };
};

export const setStudentPremiumApi = async (
  studentId: string,
  premiumUntil: string | null,
): Promise<StudentPremiumResult> => {
  guardMock();
  const { data } = await apiRequest<unknown>(`/students/${studentId}/premium`, {
    method: "PATCH",
    body: { premium_until: premiumUntil },
  });
  const rec = asRec(data);
  return {
    studentId: toStr(rec.student_id, studentId),
    premiumUntil: toUntil(rec.premium_until),
    isPremium: rec.is_premium === true,
    effectivePremiumUntil: toUntil(rec.effective_premium_until),
  };
};

// Atomik: satu id tidak ada = 422 dan tidak ada yang berubah.
export const bulkStudentPremiumApi = async (
  studentIds: number[],
  premiumUntil: string | null,
): Promise<ApiResult<BulkPremiumResult>> => {
  guardMock();
  if (studentIds.length < 1 || studentIds.length > BULK_MAX)
    throw new ApiError(
      422,
      "validation_failed",
      `Pilih 1 sampai ${BULK_MAX} siswa per permintaan.`,
    );
  const { data } = await apiRequest<unknown>("/students/premium/bulk", {
    method: "POST",
    body: { student_ids: studentIds, premium_until: premiumUntil },
  });
  const rec = asRec(data);
  return {
    data: {
      updated: Number(rec.updated ?? 0),
      unchanged: Number(rec.unchanged ?? 0),
    },
  };
};
