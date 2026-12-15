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

// Daftar siswa lintas sekolah untuk Super Admin (FE-ADMIN-001, Handoff FE v3
// bagian 4.4; FEAT-ADMIN-004). Hanya baca.
export type AdminStudentPremiumFilter = "" | "active" | "inactive";

export interface AdminStudentFilters {
  schoolId: string;
  rombelId: string;
  // Dikirim ke backend hanya bila >= 2 karakter.
  q: string;
  premium: AdminStudentPremiumFilter;
}

// Nilai mentah premium_until per tingkat (ISO atau null = tingkat itu tidak
// diatur).
export interface AdminPremiumSources {
  student: string | null;
  rombel: string | null;
  school: string | null;
}

export interface AdminStudent {
  id: string;
  name: string;
  nisn: string;
  status: string;
  schoolId: string;
  schoolName: string;
  // Efektif (gabungan tiga tingkat).
  isPremium: boolean;
  premiumUntil: string | null;
  // null = backend belum memuat field ini (BE uji sebelum FEAT-ADMIN-004).
  premiumSources: AdminPremiumSources | null;
  rombel: {
    id: string;
    name: string;
    gradeLevel: string;
    academicYearId: string;
  } | null;
  // undefined = field tidak ada; null = kartu belum pernah dibuat.
  qrRegeneratedAt: string | null | undefined;
}
