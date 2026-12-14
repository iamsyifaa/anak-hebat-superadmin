// Tambah siswa dan import siswa oleh Super Admin (Handoff FE v2, bagian 4.6).
// Semua-atau-tidak-sama-sekali: satu baris salah = tidak ada siswa disimpan.
export type StudentGender = "laki-laki" | "perempuan";

export interface CreateStudentInput {
  rombelId: string;
  name: string;
  nisn: string;
  gender: StudentGender;
}

export interface ImportRowError {
  row: number;
  field: string;
  code: string;
  message: string;
}

export interface ImportPreview {
  totalRows: number;
  validCount: number;
  invalidCount: number;
  errors: ImportRowError[];
  // Dari can_commit (setelah FEAT-ADMIN-002b). Sebelum itu undefined:
  // preview lolos belum menjamin commit lolos.
  canCommit: boolean | undefined;
}

export interface ImportCommitResult {
  batchId: string;
  committed: boolean;
  totalRows: number;
  successfulRows: number;
  rejectedRows: number;
  errors: ImportRowError[];
}
