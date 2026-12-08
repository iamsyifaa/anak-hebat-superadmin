// Requirement doc bagian 2: hanya Super Admin yang bisa bikin sekolah baru.
// Backend (POST /schools) hanya menyimpan nama & alamat; jenjang (TK/SD) dan
// penugasan kepala sekolah tidak ada di backend.
export type EducationLevel = "TK" | "SD";

export interface School {
  id: string;
  name: string;
  // Hanya terisi di mode dummy; backend tidak punya field jenjang.
  level?: EducationLevel;
  address?: string;
  // Kolom baru (Tugas FE v1.7, FE-SCH-001). null/kosong dari backend = belum
  // diisi Super Admin. Dipakai untuk kartu QR siswa. Teks bebas; kabupaten
  // ditulis lengkap dengan jenisnya ("Kabupaten Bandung", "Kota Bandung").
  kecamatan?: string;
  kabupaten?: string;
  // URL publik logo (bucket publik), bisa langsung dipakai di <img src>.
  logo?: string;
  // Kepala sekolah AKTIF sekolah ini (digabung dari GET /headmasters).
  headmasterName?: string;
  headmasterAccountId?: string;
  totalTeachers: number;
  totalStudents: number;
  createdAt: string;
}

export interface CreateSchoolInput {
  name: string;
  address?: string;
  kecamatan?: string;
  kabupaten?: string;
  // Opsional; hanya bisa ditentukan saat sekolah dibuat.
  logo?: File | null;
}

// PATCH /schools/{id} hanya menerima name, kecamatan, dan kabupaten (minimal
// satu). Nilai kosong pada kecamatan/kabupaten berarti menghapus nilainya.
export interface UpdateSchoolInput {
  name?: string;
  kecamatan?: string;
  kabupaten?: string;
}
