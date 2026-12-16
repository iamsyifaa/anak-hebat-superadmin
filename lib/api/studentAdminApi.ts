import { apiRequest, ApiError, downloadProtectedFile } from "@/lib/api/client";
import { envConfig } from "@/lib/config/envConfig";
import { asRec, pick, toList, toNum, toStr, type Rec } from "@/lib/api/mappers";
import type {
  AdminPremiumSources,
  AdminStudent,
  AdminStudentFilters,
  CreateStudentInput,
  ImportCommitResult,
  ImportPreview,
  ImportRowError,
} from "@/lib/types/studentAdminType";

// Endpoint (Super Admin dan Guru; semua-atau-tidak-sama-sekali):
//   POST /students                     {rombel_id, name, nisn, gender} -> 201
//   GET  /student-imports/template     unduh .xlsx
//   POST /student-imports/preview      multipart: file (.xlsx, maks 4 MB; batas baris dibaca dari pesan galat 422), rombel_id
//   POST /student-imports/commit       multipart yang sama
// Operasi menulis TIDAK boleh di-retry otomatis.
export const IMPORT_MAX_BYTES = 4 * 1024 * 1024;
// Preview dan commit bisa lebih lama dari batas bawaan 20 detik.
export const IMPORT_TIMEOUT_MS = 60_000;

const guardMock = () => {
  if (envConfig.useMockApi)
    throw new ApiError(
      0,
      "mock_unsupported",
      "Fitur ini belum tersedia di mode demo. Gunakan backend uji.",
    );
};

export const createStudentApi = async (input: CreateStudentInput) => {
  guardMock();
  const { data } = await apiRequest<unknown>("/students", {
    method: "POST",
    body: {
      rombel_id: Number(input.rombelId),
      name: input.name.trim(),
      nisn: input.nisn.trim(),
      gender: input.gender,
    },
  });
  const rec = asRec(data);
  return { id: toStr(rec.id), name: toStr(pick(rec, "fullname", "name")) };
};

export const downloadImportTemplateApi = () => {
  guardMock();
  return downloadProtectedFile(
    "/student-imports/template",
    "template-import-siswa.xlsx",
  );
};

const mapRowError = (raw: Rec): ImportRowError => ({
  row: toNum(pick(raw, "row", "row_number", "line")),
  field: toStr(raw.field),
  code: toStr(raw.code),
  message: toStr(pick(raw, "message", "reason", "error")),
});

// Kesalahan dari errors[] (utama; setelah FEAT-ADMIN-002b). Sebelum itu,
// preview hanya punya invalid_rows: item {row, errors: {field: [pesan]},
// codes?: {field: kode}}. Satu baris tabel dibuat per kolom dan per pesan.
const mapErrors = (rec: Rec): ImportRowError[] => {
  const errors = toList(rec.errors).map(mapRowError);
  if (errors.length > 0) return errors;
  return toList(rec.invalid_rows).flatMap((row): ImportRowError[] => {
    const row_ = toNum(pick(row, "row", "row_number", "line"));
    const codes = asRec(row.codes);
    const byField = asRec(row.errors);
    const out: ImportRowError[] = [];
    Object.entries(byField).forEach(([field, value]) => {
      const messages = Array.isArray(value) ? value.map(String) : [String(value)];
      messages.forEach((message) =>
        out.push({ row: row_, field, code: toStr(codes[field]), message }),
      );
    });
    if (out.length > 0) return out;
    // Bentuk tak dikenal: tampilkan apa adanya, jangan dibuang.
    const flat = Array.isArray(row.errors) ? row.errors.map(String).join("; ") : "";
    return [{ ...mapRowError(row), message: flat || mapRowError(row).message }];
  });
};

const buildForm = (file: File, rombelId: string) => {
  const form = new FormData();
  form.append("file", file);
  form.append("rombel_id", rombelId);
  return form;
};

export const previewImportApi = async (
  file: File,
  rombelId: string,
): Promise<ImportPreview> => {
  guardMock();
  const { data } = await apiRequest<unknown>("/student-imports/preview", {
    method: "POST",
    body: buildForm(file, rombelId),
    timeoutMs: IMPORT_TIMEOUT_MS,
  });
  const rec = asRec(data);
  return {
    totalRows: toNum(rec.total_rows),
    validCount: toNum(rec.valid_count),
    invalidCount: toNum(rec.invalid_count),
    errors: mapErrors(rec),
    canCommit: typeof rec.can_commit === "boolean" ? rec.can_commit : undefined,
  };
};

// HTTP 200 dengan committed:false BUKAN keberhasilan.
export const commitImportApi = async (
  file: File,
  rombelId: string,
): Promise<ImportCommitResult> => {
  guardMock();
  const { data } = await apiRequest<unknown>("/student-imports/commit", {
    method: "POST",
    body: buildForm(file, rombelId),
    timeoutMs: IMPORT_TIMEOUT_MS,
  });
  const rec = asRec(data);
  return {
    batchId: toStr(rec.batch_id),
    committed: rec.committed === true,
    totalRows: toNum(rec.total_rows),
    successfulRows: toNum(rec.successful_rows),
    rejectedRows: toNum(rec.rejected_rows),
    errors: mapErrors(rec),
  };
};

// Pesan manusiawi untuk kode galat siswa dan import.
const CODE_MESSAGE: Record<string, string> = {
  cross_school_nisn: "NISN ini sudah terdaftar di sekolah lain.",
  duplicate_assignment: "Siswa ini sudah terdaftar di rombel tersebut.",
  assignment_conflict:
    "Siswa ini sudah punya penempatan kelas lain yang bertabrakan.",
  nisn_conflicts_with_staff_username:
    "NISN ini sama dengan nama pengguna akun staf.",
  import_file_unparseable:
    "Berkas tidak bisa dibaca. Pastikan berformat .xlsx dan tidak rusak.",
  import_header_invalid:
    "Judul kolom tidak sesuai template. Unduh template terbaru lalu isi ulang.",
};

export const codeMessage = (code: string, fallback: string): string =>
  CODE_MESSAGE[code] ?? fallback;

export const studentErrorMessage = (error: unknown): string => {
  if (error instanceof ApiError) {
    const mapped = CODE_MESSAGE[error.code];
    if (error.code === "import_header_invalid" && mapped) {
      // details memuat kolom yang hilang; tampilkan agar mudah diperbaiki.
      const missing = Array.isArray(error.details)
        ? (error.details as unknown[])
            .map((item) => toStr(asRec(item).reason) || toStr(asRec(item).message))
            .filter(Boolean)
        : [];
      return missing.length ? `${mapped} (${missing.join("; ")})` : mapped;
    }
    // 422 ditampilkan apa adanya: client API sudah memasukkan details ke pesan.
    return mapped ?? error.message;
  }
  return error instanceof Error ? error.message : "Terjadi kesalahan.";
};

// ---------------------------------------------------------------------------
// Daftar siswa lintas sekolah (Super Admin, hanya baca; FEAT-ADMIN-004).
//   GET /students?school_id&rombel_id&q&premium&page&per_page
// Filter digabung AND. Sebelum FEAT-ADMIN-004 digabung ke BE uji, parameter
// itu diabaikan dan item tidak memuat premium_sources dan rombel.
const toIso = (value: unknown): string | null => {
  const text = toStr(value);
  return text ? text : null;
};

const mapSources = (value: unknown): AdminPremiumSources | null => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const rec = value as Rec;
  return {
    student: toIso(rec.student),
    rombel: toIso(rec.rombel),
    school: toIso(rec.school),
  };
};

const mapAdminStudent = (raw: Rec): AdminStudent => {
  const school = asRec(raw.school);
  const rombel = raw.rombel ? asRec(raw.rombel) : null;
  return {
    id: toStr(raw.id),
    name: toStr(pick(raw, "fullname", "name")),
    nisn: toStr(raw.nisn),
    status: toStr(raw.status),
    schoolId: toStr(school.id),
    schoolName: toStr(school.name),
    isPremium: raw.is_premium === true,
    premiumUntil: toIso(raw.premium_until),
    premiumSources: mapSources(raw.premium_sources),
    rombel: rombel
      ? {
          id: toStr(rombel.id),
          name: toStr(rombel.name),
          gradeLevel: toStr(rombel.grade_level),
          academicYearId: toStr(rombel.academic_year_id),
        }
      : null,
    qrRegeneratedAt:
      "qr_regenerated_at" in raw ? toIso(raw.qr_regenerated_at) : undefined,
  };
};

export const MIN_SEARCH_LENGTH = 2;

export const getAdminStudentsApi = async (
  filters: AdminStudentFilters,
  page: number,
  perPage: number,
): Promise<{ students: AdminStudent[]; total: number }> => {
  guardMock();
  const q = filters.q.trim();
  const { data, meta } = await apiRequest<unknown>("/students", {
    query: {
      page,
      per_page: perPage,
      school_id: filters.schoolId,
      rombel_id: filters.rombelId,
      // Pencarian < 2 karakter tidak dikirim.
      q: q.length >= MIN_SEARCH_LENGTH ? q : undefined,
      premium: filters.premium,
    },
  });
  const students = toList(data).map(mapAdminStudent);
  return { students, total: meta?.total ?? students.length };
};
