"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import QRCode from "qrcode";
import QrSheetCard, {
  type CardQr,
} from "@/components/features/students/QrSheetCard";
import {
  CARD_ACCOUNT_LABEL,
  CARD_WEB_LABEL,
  CARD_WEB_URL,
} from "@/lib/constants/cardConfig";
import type { CardSchoolInfo, PrintableCard } from "@/lib/types/qrCardType";

interface Props {
  items: PrintableCard[];
  school: CardSchoolInfo;
  onClose: () => void;
  // Menghapus kartu dari memori halaman.
  onClear: () => void;
}

const CARDS_PER_SHEET = 4;

const chunk = <T,>(list: T[], size: number): T[][] => {
  const result: T[][] = [];
  for (let i = 0; i < list.length; i += size)
    result.push(list.slice(i, i + size));
  return result;
};

// Pratinjau dan cetak kartu QR: 4 kartu per lembar A4 landscape (2 x 2),
// desain final KARTU-02. Isi QR akun = qr_payload dari BE (kunci masuk siswa):
// hanya ada di memori halaman; tidak ditulis ke storage, URL, atau console.
function QrPrintModal({ items, school, onClose, onClear }: Props) {
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    items.map((item) => item.studentId),
  );
  const [qrEntries, setQrEntries] = useState<Record<string, CardQr>>({});
  const [webQr, setWebQr] = useState<CardQr | null>(null);
  const [generateFailed, setGenerateFailed] = useState(false);

  // QR dibuat sekali (koreksi galat M, 20 px per modul, tanpa quiet zone; quiet
  // zone 4 modul ditambahkan di kartu) lalu dipakai ulang untuk pratinjau dan cetak.
  useEffect(() => {
    let cancelled = false;
    Promise.all(
      items.map(async (item) => {
        const modules = QRCode.create(item.qrPayload, {
          errorCorrectionLevel: "M",
        }).modules.size;
        const dataUrl = await QRCode.toDataURL(item.qrPayload, {
          errorCorrectionLevel: "M",
          margin: 0,
          width: modules * 20,
        });
        return [item.studentId, { dataUrl, modules }] as const;
      }),
    )
      .then((entries) => {
        if (cancelled) return;
        setGenerateFailed(false);
        setQrEntries(Object.fromEntries(entries));
      })
      .catch(() => {
        if (!cancelled) setGenerateFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [items]);

  // QR web: statis, sama di semua kartu (alamat resmi dari Pemilik).
  useEffect(() => {
    let cancelled = false;
    const modules = QRCode.create(CARD_WEB_URL, {
      errorCorrectionLevel: "M",
    }).modules.size;
    QRCode.toDataURL(CARD_WEB_URL, {
      errorCorrectionLevel: "M",
      margin: 0,
      width: modules * 20,
    })
      .then((dataUrl) => {
        if (!cancelled) setWebQr({ dataUrl, modules });
      })
      .catch(() => {
        if (!cancelled) setGenerateFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedItems = useMemo(
    () => items.filter((item) => selectedIds.includes(item.studentId)),
    [items, selectedIds],
  );
  const sheets = useMemo(
    () => chunk(selectedItems, CARDS_PER_SHEET),
    [selectedItems],
  );
  const allReady =
    Boolean(webQr) && selectedItems.every((item) => qrEntries[item.studentId]);

  const toggle = (studentId: string) =>
    setSelectedIds((current) =>
      current.includes(studentId)
        ? current.filter((id) => id !== studentId)
        : [...current, studentId],
    );

  // Dirender lewat portal di <body> (class qr-print-root) supaya saat dicetak
  // semua elemen halaman lain disembunyikan (lihat app/globals.css).
  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="qr-print-root fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print:static print:block print:bg-white print:p-0">
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl print:max-h-none print:max-w-none print:overflow-visible print:rounded-none print:shadow-none">
        <div className="space-y-3 border-b border-slate-100 px-5 py-4 print:hidden">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                Kartu QR siswa
              </p>
              <h2 className="mt-1 text-lg font-black text-[#203A5B]">
                Pratinjau Kartu ({selectedItems.length} kartu, {sheets.length}{" "}
                lembar A4 landscape)
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                disabled={!selectedItems.length || !allReady}
                className="rounded-xl bg-[#203A5B] px-4 py-2.5 text-xs font-black text-white transition hover:bg-[#162d47] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cetak
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup"
                className="rounded-xl px-3 py-2 text-lg font-black text-slate-400 transition hover:bg-slate-100"
              >
                ×
              </button>
            </div>
          </div>

          <p className="rounded-2xl border border-red-100 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
            Kartu ini adalah kunci masuk siswa. Bagikan hanya ke siswa yang
            bersangkutan.
          </p>
          {(!school.kecamatan || !school.kabupaten) && (
            <p className="rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800">
              Nama{" "}
              {[
                !school.kecamatan && "kecamatan",
                !school.kabupaten && "kabupaten/kota",
              ]
                .filter(Boolean)
                .join(" dan ")}{" "}
              sekolah belum diisi. Kartu tetap bisa dicetak tanpa bagian yang
              kosong; lengkapi dulu di menu Sekolah bila perlu.
            </p>
          )}
          {generateFailed && (
            <p className="rounded-2xl border border-red-100 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
              QR gagal dibuat dari data kartu. Tutup pratinjau dan buat kartunya
              lagi.
            </p>
          )}
          <div className="rounded-2xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">
            <p className="font-black text-[#203A5B]">Cara memakai kartu</p>
            <p className="mt-1">
              QR kiri (&ldquo;{CARD_WEB_LABEL}&rdquo;) membuka aplikasi siswa.
              QR kanan adalah kunci masuk akun siswa: pindai di halaman login
              aplikasi siswa untuk masuk tanpa mengetik NISN dan password.
            </p>
            <p className="mt-1 text-amber-800">
              Sebelum mencetak kartu produksi, uji pindai KEDUA QR dari hasil
              cetak di minimal 2 HP.
            </p>
          </div>
          <p className="text-xs font-semibold text-slate-500">
            Untuk menyimpan PDF: tekan Cetak, lalu pilih Tujuan &rarr; Simpan
            sebagai PDF. Pastikan ukuran kertas A4 (landscape) dan skala 100%
            (bukan &ldquo;Sesuaikan&rdquo;).
          </p>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row print:block print:overflow-visible">
          <div className="shrink-0 space-y-1 border-b border-slate-100 p-4 md:w-72 md:border-b-0 md:border-r print:hidden">
            <p className="mb-2 text-xs font-black text-[#203A5B]">
              Kartu yang dicetak
            </p>
            {items.map((item) => (
              <label
                key={item.studentId}
                className="flex cursor-pointer items-center gap-2 rounded-xl px-2 py-2 text-xs font-semibold text-[#203A5B] hover:bg-slate-50"
              >
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[#203A5B]"
                  checked={selectedIds.includes(item.studentId)}
                  onChange={() => toggle(item.studentId)}
                />
                <span className="min-w-0 flex-1 truncate">{item.name}</span>
              </label>
            ))}
            <div className="pt-3">
              <button
                type="button"
                onClick={() => {
                  onClear();
                  onClose();
                }}
                className="w-full rounded-xl border border-red-100 px-3 py-2 text-[11px] font-black text-red-600 transition hover:bg-red-50"
              >
                Hapus kartu dari layar
              </button>
              <p className="mt-1 text-[10px] font-semibold text-slate-400">
                QR juga otomatis terhapus dari memori saat halaman ditutup.
              </p>
            </div>
          </div>

          <div className="flex flex-1 flex-wrap content-start justify-center gap-6 bg-slate-100 p-5 print:block print:bg-white print:p-0">
            {sheets.map((sheet, index) => (
              <div key={index} className="qr-sheet-wrap">
                <div className="qr-sheet">
                  {sheet.map((item) => (
                    <QrSheetCard
                      key={item.studentId}
                      name={item.name}
                      classLabel={item.classLabel}
                      schoolName={school.schoolName}
                      kecamatan={school.kecamatan}
                      kabupaten={school.kabupaten}
                      qr={qrEntries[item.studentId] ?? null}
                      webQr={webQr}
                      webLabel={CARD_WEB_LABEL}
                      accountLabel={CARD_ACCOUNT_LABEL}
                    />
                  ))}
                </div>
              </div>
            ))}
            {!sheets.length && (
              <p className="p-10 text-sm font-semibold text-slate-400 print:hidden">
                Pilih minimal satu kartu untuk dicetak.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default QrPrintModal;
