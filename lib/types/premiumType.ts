// Premium siswa/kelas/sekolah (Tugas FE v1.7 FE-PREM-005, kontrak DRAF).
// premium_until = nilai tingkat itu sendiri (ISO 8601 UTC, null = tidak ada).
export interface PremiumRombel {
  id: string;
  name: string;
  gradeLevel: string;
  academicYearId: string;
  premiumUntil: string | null;
  // Dari FEAT-ADMIN-003 (ada di BE uji). undefined = field tidak ada.
  studentCount?: number;
  qrPendingCount?: number;
  // Nama wali kelas (guru dengan penempatan aktif); kosong bila tidak terbaca.
  waliKelas?: string[];
}

export interface StudentPremiumResult {
  studentId: string;
  premiumUntil: string | null;
  isPremium: boolean;
  effectivePremiumUntil: string | null;
}

export interface BulkPremiumResult {
  updated: number;
  unchanged: number;
}

export type PremiumLevel = "school" | "rombel" | "student";
