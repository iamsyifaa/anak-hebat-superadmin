"use client";

import { useLayoutEffect, useRef } from "react";

export type CardQr = {
  dataUrl: string; // gambar modul QR tanpa quiet zone
  modules: number; // jumlah modul per sisi (bergantung panjang isi QR)
};

type QrSheetCardProps = {
  name: string;
  classLabel: string;
  schoolName: string;
  kecamatan: string | null;
  kabupaten: string | null;
  qr: CardQr | null; // QR akun siswa (qr_payload, unik per siswa)
  webQr: CardQr | null; // QR web (sama di semua kartu)
  webLabel: string; // label di bawah QR web
  accountLabel: string; // label di bawah QR akun
};

// Ukuran simbol QR (area modul) 3,5 cm, error correction M. Quiet zone 4 modul
// ditambahkan DI LUAR simbol, jadi kotak putih QR sedikit lebih besar dari 3,5 cm.
// Ukuran QR web belum ditetapkan Pemilik; sementara disamakan dengan QR akun.
export const QR_SYMBOL_MM = 35;
const QUIET_ZONE_MODULES = 4;

// Ukuran huruf mengecil untuk teks panjang supaya kartu tidak terpotong.
// Batas BE: nama sekolah 150, kecamatan 100, kabupaten 100 karakter.
const footerSize = (length: number) => {
  if (length > 140) return "text-[5pt]";
  if (length > 100) return "text-[5.5pt]";
  if (length > 52) return "text-[7pt]";
  return "text-[9pt]";
};

// "Kecamatan {kecamatan}, {kabupaten}". Bagian yang kosong dilewati (tidak pernah
// tercetak "null"), dan awalan "Kecamatan" dari data tidak digandakan.
const formatRegion = (kecamatan: string | null, kabupaten: string | null) => {
  const district = kecamatan?.trim().replace(/^kecamatan\s+/i, "");
  return [district ? `Kecamatan ${district}` : "", kabupaten?.trim() ?? ""]
    .filter(Boolean)
    .join(", ");
};

function QrImage({ qr, alt }: { qr: CardQr | null; alt: string }) {
  if (!qr) {
    return (
      <div className="flex h-[43mm] w-[43mm] items-center justify-center bg-slate-100 text-[8pt] font-bold text-slate-400">
        Membuat QR...
      </div>
    );
  }

  const quietMm = (QR_SYMBOL_MM / qr.modules) * QUIET_ZONE_MODULES;

  return (
    <div className="bg-white" style={{ padding: `${quietMm}mm` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={qr.dataUrl}
        alt={alt}
        style={{ width: `${QR_SYMBOL_MM}mm`, height: `${QR_SYMBOL_MM}mm`, imageRendering: "pixelated" }}
      />
    </div>
  );
}

// Nama siswa (maks. 150 karakter) tidak boleh terpotong: huruf dikecilkan bertahap
// sampai seluruh nama muat di area nama (tinggi tetap supaya posisi QR sama di semua kartu).
function FitName({ name }: { name: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const text = textRef.current;
    if (!box || !text) return;
    let size = 13;
    text.style.fontSize = `${size}pt`;
    while (text.scrollHeight > box.clientHeight && size > 4) {
      size -= 0.25;
      text.style.fontSize = `${size}pt`;
    }
  }, [name]);

  return (
    <div ref={boxRef} className="mt-[1.5mm] flex h-[10mm] items-center justify-center overflow-hidden">
      <p ref={textRef} className="font-bold leading-[1.15] [overflow-wrap:anywhere]">
        {name}
      </p>
    </div>
  );
}

// Panah digambar sebagai SVG (bukan warna latar) supaya tetap tercetak walau
// opsi "grafik latar belakang" di dialog cetak dimatikan.
function ArrowRight() {
  return (
    <svg viewBox="0 0 100 40" className="h-[5mm] w-[12mm] shrink-0" aria-hidden="true">
      <path d="M0 15H64V0L100 20L64 40V25H0Z" fill="#000000" />
    </svg>
  );
}

// Satu kartu laporan kebiasaan, landscape 148,5 x 104,5 mm (seperempat A4
// landscape; 2 kolom x 2 baris per lembar). Susunan desain final: judul; nama siswa;
// kelas; dua QR sejajar dengan panah ke kanan (web dulu, lalu akun); garis tebal;
// footer nama SD (kiri) dan wilayah (kanan). Hitam-putih, tanpa NISN, foto, logo,
// dan teks alamat web.
function QrSheetCard({
  name,
  classLabel,
  schoolName,
  kecamatan,
  kabupaten,
  qr,
  webQr,
  webLabel,
  accountLabel,
}: QrSheetCardProps) {
  const region = formatRegion(kecamatan, kabupaten);

  return (
    <div className="qr-card flex h-full w-full flex-col overflow-hidden bg-white px-[9mm] py-[4mm] text-black">
      <div className="text-center leading-tight">
        <p className="text-[14pt] font-extrabold uppercase">Kartu Laporan</p>
        <p className="text-[14pt] font-extrabold">Kebiasaan Anak Hebat</p>
        <FitName name={name} />
        <p className="line-clamp-1 text-[10.5pt] [overflow-wrap:anywhere]">{classLabel}</p>
      </div>

      {/* Sisa tinggi kartu: baris QR diletakkan di tengahnya. */}
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <div className="grid grid-cols-[auto_16mm_auto] items-center justify-items-center">
          <QrImage qr={webQr} alt="QR web anakhebat" />
          <ArrowRight />
          <QrImage qr={qr} alt={`QR ${name}`} />
          <p className="text-[9.5pt] leading-tight">{webLabel}</p>
          <span />
          <p className="text-[9.5pt] leading-tight">{accountLabel}</p>
        </div>
      </div>

      <div className="mt-[1mm] w-full shrink-0 border-t-[0.9mm] border-black" />

      <div className="mt-[1.5mm] grid shrink-0 grid-cols-[2fr_3fr] gap-x-[5mm] font-bold leading-tight">
        <p className={`uppercase [overflow-wrap:anywhere] ${footerSize(schoolName.length)}`}>
          {schoolName}
        </p>
        <p className={`[overflow-wrap:anywhere] ${footerSize(region.length)}`}>{region}</p>
      </div>
    </div>
  );
}

export default QrSheetCard;
