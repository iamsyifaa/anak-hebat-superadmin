"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import DataTable from "react-data-table-component";
import { getErrorMessage } from "@/lib/api/client";
import { getSchoolOptionsApi, getSchoolRombelsApi } from "@/lib/api/premiumApi";
import {
  getAdminStudentsApi,
  MIN_SEARCH_LENGTH,
} from "@/lib/api/studentAdminApi";
import type { PremiumRombel } from "@/lib/types/premiumType";
import type {
  AdminStudent,
  AdminStudentFilters,
  AdminStudentPremiumFilter,
} from "@/lib/types/studentAdminType";
import { formatJakartaDate, isPremiumActive } from "@/lib/utils/premiumDate";
import { useDebounce } from "@/hook/useDebounce";
import MainSelect from "@/components/ui/Select/MainSelect";
import TextInput from "@/components/ui/Input/TextInput";
import ErrorAlert from "@/components/ui/Alert/ErrorAlert";
import StatusBadge from "@/components/ui/Badge/StatusBadge";

// FE-ADMIN-001: daftar siswa lintas sekolah untuk Super Admin (hanya baca).
// Dipakai ulang oleh Kelola Premium (pilih siswa) lewat prop `selection`.
export interface StudentSelection {
  selectedIds: Set<string>;
  max: number;
  onToggle: (student: AdminStudent) => void;
  onSelectMany: (students: AdminStudent[]) => void;
}

interface Props {
  selection?: StudentSelection;
  // Naik setiap kali data di luar daftar berubah (mis. premium baru disimpan).
  refreshKey?: number;
  // Kolom "Aksi" per baris (mis. Buat kartu di tab Kartu QR).
  renderAction?: (student: AdminStudent) => ReactNode;
}

const EMPTY: AdminStudentFilters = {
  schoolId: "",
  rombelId: "",
  q: "",
  premium: "",
};

const PREMIUM_OPTIONS: { label: string; value: AdminStudentPremiumFilter }[] = [
  { label: "Semua status Premium", value: "" },
  { label: "Premium aktif", value: "active" },
  { label: "Tidak premium", value: "inactive" },
];

const STATUS_LABEL: Record<string, string> = {
  active: "Aktif",
  inactive: "Nonaktif",
  graduated: "Lulus",
};

const SOURCE_LABEL = {
  student: "Siswa",
  rombel: "Kelas",
  school: "Sekolah",
} as const;

// Tingkat yang masih aktif. null pada sebuah tingkat = tingkat itu tidak diatur.
const activeSources = (student: AdminStudent): string => {
  if (!student.premiumSources) return "-";
  const active = (
    Object.keys(SOURCE_LABEL) as (keyof typeof SOURCE_LABEL)[]
  ).filter((key) => isPremiumActive(student.premiumSources?.[key]));
  return active.length ? active.map((key) => SOURCE_LABEL[key]).join(", ") : "-";
};

interface Result {
  key: string;
  students: AdminStudent[];
  total: number;
  error: string | null;
}

function AdminStudentList({ selection, refreshKey = 0, renderAction }: Props) {
  const [filters, setFilters] = useState<AdminStudentFilters>(EMPTY);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [schools, setSchools] = useState<{ id: string; name: string }[]>([]);
  const [rombels, setRombels] = useState<{
    schoolId: string;
    rows: PremiumRombel[];
  } | null>(null);
  const [optionsError, setOptionsError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  // Jeda ketik; pencarian < 2 karakter tidak dikirim.
  const debouncedQ = useDebounce(filters.q, 400);
  const effective = useMemo<AdminStudentFilters>(
    () => ({ ...filters, q: debouncedQ }),
    [filters, debouncedQ],
  );
  const searchTooShort =
    filters.q.trim().length > 0 && filters.q.trim().length < MIN_SEARCH_LENGTH;

  useEffect(() => {
    let cancelled = false;
    getSchoolOptionsApi()
      .then((rows) => {
        if (!cancelled) setSchools(rows);
      })
      .catch((err) => {
        if (!cancelled)
          setOptionsError(getErrorMessage(err, "Gagal memuat daftar sekolah."));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!filters.schoolId) return;
    let cancelled = false;
    const schoolId = filters.schoolId;
    getSchoolRombelsApi(schoolId)
      .then((rows) => {
        if (!cancelled) setRombels({ schoolId, rows });
      })
      .catch((err) => {
        if (!cancelled) {
          setOptionsError(getErrorMessage(err, "Gagal memuat daftar kelas."));
          setRombels({ schoolId, rows: [] });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [filters.schoolId]);

  const rombelRows =
    filters.schoolId && rombels?.schoolId === filters.schoolId
      ? rombels.rows
      : [];
  const rombelLoading =
    Boolean(filters.schoolId) && rombels?.schoolId !== filters.schoolId;

  const key = JSON.stringify({ effective, page, perPage, refreshKey });
  useEffect(() => {
    let cancelled = false;
    getAdminStudentsApi(effective, page, perPage)
      .then(({ students, total }) => {
        if (!cancelled) setResult({ key, students, total, error: null });
      })
      .catch((err) => {
        if (!cancelled)
          setResult({
            key,
            students: [],
            total: 0,
            error: getErrorMessage(err, "Gagal memuat daftar siswa."),
          });
      });
    return () => {
      cancelled = true;
    };
    // key sudah mewakili effective, page, perPage, dan refreshKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const loading = !result || result.key !== key;
  const rows = result?.students ?? [];
  const anyFilter = Boolean(
    effective.schoolId ||
      effective.rombelId ||
      effective.premium ||
      effective.q.trim().length >= MIN_SEARCH_LENGTH,
  );
  // BE uji lama mengabaikan filter dan tidak memuat premium_sources.
  const filtersIgnored =
    anyFilter &&
    !loading &&
    rows.length > 0 &&
    rows.every((row) => row.premiumSources === null);

  const update = (changes: Partial<AdminStudentFilters>) => {
    setFilters((current) => ({ ...current, ...changes }));
    setPage(1);
  };

  const selected = selection?.selectedIds;
  const columns = [
    ...(selection
      ? [
          {
            name: "",
            width: "48px",
            cell: (row: AdminStudent) => {
              const checked = selected?.has(row.id) ?? false;
              const full = !checked && (selected?.size ?? 0) >= selection.max;
              return (
                <input
                  type="checkbox"
                  aria-label={`Pilih ${row.name}`}
                  checked={checked}
                  disabled={full}
                  onChange={() => selection.onToggle(row)}
                  className="h-4 w-4 accent-[#203A5B]"
                />
              );
            },
          },
        ]
      : []),
    {
      name: "Siswa",
      minWidth: "190px",
      cell: (row: AdminStudent) => (
        <div>
          <p className="font-semibold">{row.name || "-"}</p>
          <p className="text-xs text-slate-400">
            NISN {row.nisn || "-"} · ID {row.id}
          </p>
        </div>
      ),
    },
    {
      name: "Sekolah",
      minWidth: "170px",
      cell: (row: AdminStudent) => row.schoolName || "-",
    },
    {
      name: "Kelas",
      minWidth: "130px",
      cell: (row: AdminStudent) =>
        row.rombel ? (
          `Kelas ${row.rombel.gradeLevel} · ${row.rombel.name}`
        ) : (
          <span className="text-xs italic text-slate-400">
            {row.premiumSources === null ? "-" : "Tanpa kelas aktif"}
          </span>
        ),
    },
    {
      name: "Status",
      cell: (row: AdminStudent) => (
        <StatusBadge
          label={STATUS_LABEL[row.status] ?? (row.status || "-")}
          tone={row.status === "active" ? "active" : "inactive"}
        />
      ),
    },
    {
      name: "Premium",
      minWidth: "150px",
      cell: (row: AdminStudent) =>
        row.isPremium && row.premiumUntil ? (
          <div className="flex flex-col gap-1">
            <StatusBadge label="Premium aktif" tone="active" />
            <span className="text-xs font-semibold text-slate-500">
              s.d. {formatJakartaDate(row.premiumUntil)}
            </span>
          </div>
        ) : (
          <StatusBadge label="Tidak premium" tone="inactive" />
        ),
    },
    {
      name: "Tingkat asal",
      minWidth: "120px",
      cell: (row: AdminStudent) => (
        <span className="text-xs font-semibold">{activeSources(row)}</span>
      ),
    },
    {
      name: "Kartu QR",
      minWidth: "130px",
      cell: (row: AdminStudent) =>
        row.qrRegeneratedAt === undefined ? (
          <span className="text-xs text-slate-400">Belum diketahui</span>
        ) : row.qrRegeneratedAt ? (
          <div className="text-xs">
            <StatusBadge label="Sudah pernah dibuat" tone="active" />
            <p className="mt-1 text-slate-400">
              {formatJakartaDate(row.qrRegeneratedAt)}
            </p>
          </div>
        ) : (
          <span className="text-xs text-slate-500">Belum dibuat</span>
        ),
    },
    ...(renderAction
      ? [
          {
            name: "Aksi",
            minWidth: "150px",
            cell: (row: AdminStudent) => renderAction(row),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-4">
      {optionsError && (
        <ErrorAlert message={optionsError} onClose={() => setOptionsError(null)} />
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MainSelect
          id="admin-students-school"
          name="school"
          label="Sekolah"
          value={filters.schoolId}
          options={[
            { label: "Semua sekolah", value: "" },
            ...schools.map((item) => ({ label: item.name, value: item.id })),
          ]}
          // Kelas milik sekolah lain tidak boleh terbawa.
          onChange={(event) =>
            update({ schoolId: event.target.value, rombelId: "" })
          }
        />
        <MainSelect
          id="admin-students-rombel"
          name="rombel"
          label="Kelas (tahun ajaran aktif)"
          value={filters.rombelId}
          options={[
            {
              label: !filters.schoolId
                ? "Pilih sekolah dulu"
                : rombelLoading
                  ? "Memuat kelas..."
                  : "Semua kelas",
              value: "",
            },
            ...rombelRows.map((row) => ({
              label: `Kelas ${row.gradeLevel} · ${row.name}`,
              value: row.id,
            })),
          ]}
          onChange={(event) => update({ rombelId: event.target.value })}
        />
        <MainSelect
          id="admin-students-premium"
          name="premium"
          label="Premium"
          value={filters.premium}
          options={PREMIUM_OPTIONS}
          onChange={(event) =>
            update({ premium: event.target.value as AdminStudentPremiumFilter })
          }
        />
        <TextInput
          id="admin-students-q"
          name="q"
          label="Cari nama atau NISN"
          required={false}
          value={filters.q}
          placeholder="Minimal 2 karakter"
          hint={searchTooShort ? "Ketik minimal 2 karakter untuk mencari." : undefined}
          onChange={(event) => update({ q: event.target.value })}
        />
      </div>

      {filtersIgnored && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700">
          Backend yang terhubung belum mendukung filter dan daftar lengkap ini
          (FEAT-ADMIN-004 belum digabung). Hasil di bawah belum tersaring.
        </p>
      )}

      {result?.error && <ErrorAlert message={result.error} />}

      {selection && (
        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-500">
          <button
            type="button"
            disabled={loading || rows.length === 0}
            onClick={() => selection.onSelectMany(rows)}
            className="rounded-xl border-2 border-[#D7EFFF] px-3 py-2 font-black text-[#203A5B] hover:bg-[#D7EFFF]/40 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Pilih semua di halaman ini
          </button>
          <span>
            {selected?.size ?? 0} dipilih (maks. {selection.max}); pilihan
            tetap tersimpan saat pindah halaman atau mengganti filter.
          </span>
        </div>
      )}

      <DataTable
        columns={columns}
        data={rows}
        progressPending={loading}
        pagination
        paginationServer
        paginationTotalRows={result?.total ?? 0}
        paginationPerPage={perPage}
        paginationDefaultPage={page}
        paginationRowsPerPageOptions={[10, 20, 50, 100]}
        onChangePage={setPage}
        onChangeRowsPerPage={(newPerPage, newPage) => {
          setPerPage(newPerPage);
          setPage(newPage);
        }}
        noDataComponent={
          <p className="py-6 text-sm font-semibold text-slate-400">
            Tidak ada siswa yang cocok.
          </p>
        }
      />
    </div>
  );
}

export default AdminStudentList;
