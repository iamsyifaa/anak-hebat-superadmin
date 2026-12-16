"use client";

import { ChangeEvent, useRef, useState } from "react";
import {
  codeMessage,
  commitImportApi,
  downloadImportTemplateApi,
  IMPORT_MAX_BYTES,
  previewImportApi,
  studentErrorMessage,
} from "@/lib/api/studentAdminApi";
import type {
  ImportCommitResult,
  ImportPreview,
  ImportRowError,
} from "@/lib/types/studentAdminType";
import PrimaryButton from "@/components/ui/Button/PrimaryButton";
import OutlineButton from "@/components/ui/Button/OutlineButton";
import ErrorAlert from "@/components/ui/Alert/ErrorAlert";
import { isUncertainFailure } from "@/lib/api/qrCardApi";
import RombelPicker from "./RombelPicker";

// Kunci yang mengikat hasil Preview ke berkas dan kelas yang dipilih. Bila
// salah satunya berubah, Preview lama tidak boleh dipakai untuk Commit.
const keyOf = (file: File | null, rombelId: string) =>
  file ? `${rombelId}|${file.name}|${file.size}|${file.lastModified}` : "";

function ErrorTable({ errors }: { errors: ImportRowError[] }) {
  return (
    <div className="max-h-80 overflow-auto rounded-xl border border-slate-200">
      <table className="w-full text-left text-xs">
        <thead className="sticky top-0 bg-slate-50 font-black uppercase tracking-wide text-[#203A5B]">
          <tr>
            <th className="px-3 py-2">Baris</th>
            <th className="px-3 py-2">Kolom</th>
            <th className="px-3 py-2">Alasan</th>
          </tr>
        </thead>
        <tbody>
          {errors.map((item, index) => (
            <tr key={`${item.row}-${item.field}-${index}`} className="border-t border-slate-100">
              <td className="px-3 py-2 font-bold">{item.row || "-"}</td>
              <td className="px-3 py-2">{item.field || "-"}</td>
              <td className="px-3 py-2">
                {codeMessage(item.code, item.message || "Data tidak valid.")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Preview lalu Commit. Semua-atau-tidak-sama-sekali: satu baris salah = tidak
// ada siswa yang disimpan. Tanpa retry otomatis; tombol tidak bisa ditekan dua kali.
function ImportPanel() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [rombelId, setRombelId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    key: string;
    data: ImportPreview;
  } | null>(null);
  const [result, setResult] = useState<ImportCommitResult | null>(null);
  const [busy, setBusy] = useState<"template" | "preview" | "commit" | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const working = useRef(false);

  const currentKey = keyOf(file, rombelId);
  const activePreview = preview && preview.key === currentKey ? preview.data : null;
  const previewErrors = activePreview?.errors ?? [];
  // can_commit dari backend bila ada; sebelum itu, hanya bila tanpa kesalahan.
  const canCommit = activePreview
    ? (activePreview.canCommit ??
      (activePreview.invalidCount === 0 && previewErrors.length === 0))
    : false;

  const run = async (kind: "template" | "preview" | "commit", job: () => Promise<void>) => {
    if (working.current) return;
    working.current = true;
    setBusy(kind);
    setError(null);
    try {
      await job();
    } catch (err) {
      setError(studentErrorMessage(err));
    } finally {
      working.current = false;
      setBusy(null);
    }
  };

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0] ?? null;
    // Kosongkan input supaya berkas hasil perbaikan dengan nama yang sama bisa
    // dipilih lagi (tanpa ini, memilih berkas bernama sama tidak memicu apa-apa).
    // Nama berkas yang dipilih ditampilkan terpisah di bawah.
    event.target.value = "";
    setResult(null);
    setPreview(null);
    if (!picked) {
      setFile(null);
      setFileError(null);
      return;
    }
    if (!/\.xlsx$/i.test(picked.name)) {
      setFile(null);
      setFileError("Berkas harus berformat .xlsx (bukan .xls atau .csv).");
      return;
    }
    if (picked.size > IMPORT_MAX_BYTES) {
      setFile(null);
      setFileError("Ukuran berkas maksimal 4 MB.");
      return;
    }
    setFileError(null);
    setFile(picked);
  };

  const doPreview = () =>
    run("preview", async () => {
      if (!file || !rombelId) return;
      setResult(null);
      const data = await previewImportApi(file, rombelId);
      setPreview({ key: keyOf(file, rombelId), data });
    });

  const doCommit = () =>
    run("commit", async () => {
      if (!file || !rombelId || !canCommit) return;
      try {
        setResult(await commitImportApi(file, rombelId));
      } catch (err) {
        if (isUncertainFailure(err)) {
          // Respons hilang: siswa mungkin sudah tersimpan. Jangan diulang.
          setPreview(null);
          setError(
            "Hasil Commit tidak pasti: respons tidak diterima, tetapi siswa mungkin sudah tersimpan. Jangan ulangi dulu; periksa tab Daftar Siswa pada kelas ini, lalu Preview ulang bila memang belum ada.",
          );
          return;
        }
        throw err;
      }
    });

  const ready = Boolean(file && rombelId);

  return (
    <div className="max-w-2xl space-y-4">
      <p className="text-sm font-semibold text-slate-500">
        Import bersifat semua-atau-tidak-sama-sekali: bila ada satu baris yang
        salah, tidak ada siswa yang disimpan. Perbaiki berkas lalu lakukan
        Preview ulang.
      </p>

      {error && <ErrorAlert message={error} onClose={() => setError(null)} />}

      <RombelPicker
        rombelId={rombelId}
        onChange={(id) => {
          setRombelId(id);
          setResult(null);
        }}
      />

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-52">
            <OutlineButton
              label={busy === "template" ? "Mengunduh..." : "Unduh Template"}
              disabled={busy !== null}
              onClick={() => void run("template", downloadImportTemplateApi)}
            />
          </div>
          <span className="text-xs font-semibold text-slate-500">
            .xlsx, maks. 4 MB
          </span>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={handleFile}
          className="block w-full text-xs font-semibold text-[#203A5B] file:mr-3 file:rounded-xl file:border-0 file:bg-[#203A5B] file:px-4 file:py-2.5 file:text-xs file:font-black file:text-white hover:file:bg-[#162d47]"
        />
        {file && (
          <p className="text-xs font-semibold text-slate-600">
            Berkas dipilih: <span className="font-black">{file.name}</span>
          </p>
        )}
        {fileError && (
          <p className="text-xs font-bold text-red-600">{fileError}</p>
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        <PrimaryButton
          label="Preview"
          fullWidth={false}
          loading={busy === "preview"}
          disabled={!ready || busy !== null}
          onClick={() => void doPreview()}
        />
        <PrimaryButton
          label="Commit (simpan siswa)"
          fullWidth={false}
          loading={busy === "commit"}
          disabled={!canCommit || busy !== null || result?.committed === true}
          onClick={() => void doCommit()}
        />
      </div>

      {activePreview && !result && (
        <div className="space-y-2">
          <p className="text-sm font-bold text-[#203A5B]">
            {activePreview.totalRows} baris dibaca
            {previewErrors.length > 0
              ? `, ${previewErrors.length} kesalahan ditemukan. Tidak ada siswa yang akan disimpan sampai berkas diperbaiki.`
              : canCommit
                ? ". Tidak ada kesalahan; berkas siap di-commit."
                : "."}
          </p>
          {previewErrors.length > 0 && <ErrorTable errors={previewErrors} />}
          {previewErrors.length === 0 &&
            activePreview.canCommit === undefined && (
              <p className="text-xs font-semibold text-amber-700">
                Preview yang lolos belum menjamin commit lolos. Hasil akhir
                ditentukan saat Commit.
              </p>
            )}
        </div>
      )}

      {result && result.committed && (
        <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-bold text-emerald-700">
          Berhasil: {result.successfulRows} siswa disimpan.
        </p>
      )}
      {result && !result.committed && (
        <div className="space-y-2">
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-bold text-rose-700">
            Tidak ada siswa yang disimpan. Perbaiki kesalahan di bawah lalu
            lakukan Preview ulang.
          </p>
          {result.errors.length > 0 && <ErrorTable errors={result.errors} />}
        </div>
      )}
    </div>
  );
}

export default ImportPanel;
