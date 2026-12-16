// Kartu QR oleh Super Admin (FE-ADMIN-003, Handoff FE v4 bagian 4.5).
// qr_payload adalah KUNCI MASUK siswa: hanya boleh ada di memori halaman.
export interface CardSchoolInfo {
  schoolName: string;
  // Nama wilayah; null bila belum diisi (kartu tetap bisa dicetak).
  kecamatan: string | null;
  kabupaten: string | null;
}

export interface PrintableCard {
  studentId: string;
  name: string;
  // Contoh: "Kelas 5 · Cendekia"
  classLabel: string;
  qrPayload: string;
}

export interface ClassCardsResult {
  school: CardSchoolInfo;
  cards: PrintableCard[];
  total: number;
  skippedAlreadyIssued: number;
}
