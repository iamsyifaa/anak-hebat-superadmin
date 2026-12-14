import { apiRequest, ApiError, downloadProtectedFile } from "@/lib/api/client";
import { envConfig } from "@/lib/config/envConfig";
import { asRec, pick, toList, toNum, toStr, type Rec } from "@/lib/api/mappers";
import type {
  CreateStudentInput,
  ImportCommitResult,
  ImportPreview,
  ImportRowError,
} from "@/lib/types/studentAdminType";

// Endpoint (Super Admin dan Guru; semua-atau-tidak-sama-sekali):
//   POST /students                     {rombel_id, name, nisn, gender} -> 201
//   GET  /student-imports/template     unduh .xlsx
//   POST /student-imports/preview      multipart: file (.xlsx, maks 4 MB, 200 baris), rombel_id
//   POST /student-imports/commit       multipart yang sama
// Operasi menulis TIDAK boleh di-retry otomatis.
export const IMPORT_MAX_BYTES = 4 * 1024 * 1024;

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

// Kesalahan dari errors[] (utama). Sebelum FEAT-ADMIN-002b, preview hanya
// punya field lama invalid_rows; dipakai sebagai cadangan.
const mapErrors = (rec: Rec): ImportRowError[] => {
  const errors = toList(rec.errors).map(mapRowError);
  if (errors.length > 0) return errors;
  return toList(rec.invalid_rows).map((row) => {
    const mapped = mapRowError(row);
    if (mapped.message) return mapped;
    const nested = Array.isArray(row.errors) ? row.errors.map(String) : [];
    return { ...mapped, message: nested.join("; ") };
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
    if (mapped) return mapped;
    // 422 ditampilkan apa adanya (pesan dari backend), lengkap dengan detail.
    const details = Array.isArray(error.details)
      ? (error.details as unknown[])
          .map((item) => {
            const rec = asRec(item);
            const reason = toStr(rec.reason);
            return reason ? `${toStr(rec.field)}: ${reason}`.replace(/^: /, "") : "";
          })
          .filter(Boolean)
      : [];
    return details.length
      ? `${error.message} (${details.join("; ")})`
      : error.message;
  }
  return error instanceof Error ? error.message : "Terjadi kesalahan.";
};
