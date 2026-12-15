"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import DataTable from "react-data-table-component";
import { getErrorMessage } from "@/lib/api/client";
import { getOrdersApi, getPlansApi } from "@/lib/api/paymentApi";
import { getSchoolOptionsApi } from "@/lib/api/premiumApi";
import type {
  AdminPremiumOrder,
  OrderFilters,
  PremiumOrderStatus,
  PremiumPlan,
} from "@/lib/types/paymentType";
import { formatJakartaDateTime, formatRupiah } from "@/lib/utils/formatRupiah";
import MainSelect from "@/components/ui/Select/MainSelect";
import TextInput from "@/components/ui/Input/TextInput";
import PrimaryButton from "@/components/ui/Button/PrimaryButton";
import OutlineButton from "@/components/ui/Button/OutlineButton";
import ErrorAlert from "@/components/ui/Alert/ErrorAlert";
import StatusBadge from "@/components/ui/Badge/StatusBadge";

const EMPTY: OrderFilters = {
  status: "",
  studentId: "",
  schoolId: "",
  planId: "",
  createdFrom: "",
  createdTo: "",
};

const STATUS_OPTIONS: { label: string; value: "" | PremiumOrderStatus }[] = [
  { label: "Semua status", value: "" },
  { label: "Menunggu pembayaran", value: "pending" },
  { label: "Berhasil", value: "paid" },
  { label: "Kedaluwarsa", value: "expired" },
  { label: "Gagal", value: "failed" },
];

const STATUS_TONE: Record<PremiumOrderStatus, "active" | "inactive"> = {
  pending: "inactive",
  paid: "active",
  expired: "inactive",
  failed: "inactive",
};
const STATUS_LABEL: Record<PremiumOrderStatus, string> = {
  pending: "Menunggu",
  paid: "Berhasil",
  expired: "Kedaluwarsa",
  failed: "Gagal",
};

interface Result {
  key: string;
  orders: AdminPremiumOrder[];
  total: number;
  error: string | null;
}

function OrdersPanel() {
  const [draft, setDraft] = useState<OrderFilters>(EMPTY);
  const [applied, setApplied] = useState<OrderFilters>(EMPTY);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [result, setResult] = useState<Result | null>(null);
  const [schools, setSchools] = useState<{ id: string; name: string }[]>([]);
  const [plans, setPlans] = useState<PremiumPlan[]>([]);

  // Opsi filter: gagal memuat tidak menghalangi daftar pesanan.
  useEffect(() => {
    let cancelled = false;
    getSchoolOptionsApi()
      .then((rows) => !cancelled && setSchools(rows))
      .catch(() => undefined);
    getPlansApi()
      .then((rows) => !cancelled && setPlans(rows))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const key = JSON.stringify({ applied, page, perPage });
  useEffect(() => {
    let cancelled = false;
    getOrdersApi(applied, page, perPage)
      .then(({ orders, total }) => {
        if (!cancelled) setResult({ key, orders, total, error: null });
      })
      .catch((err) => {
        if (!cancelled)
          setResult({
            key,
            orders: [],
            total: 0,
            error: getErrorMessage(err, "Gagal memuat pesanan."),
          });
      });
    return () => {
      cancelled = true;
    };
    // key sudah mewakili applied, page, dan perPage.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const loading = !result || result.key !== key;
  const rows = result?.orders ?? [];

  const columns = [
    {
      name: "Waktu",
      cell: (row: AdminPremiumOrder) => formatJakartaDateTime(row.createdAt),
      minWidth: "170px",
    },
    {
      name: "Siswa",
      cell: (row: AdminPremiumOrder) => (
        <div>
          <p className="font-semibold">{row.studentName || "-"}</p>
          <p className="text-xs text-slate-400">
            ID {row.studentId || "-"}
            {row.studentNisn ? ` · NISN ${row.studentNisn}` : ""}
          </p>
          {row.schoolName && (
            <p className="text-xs text-slate-400">{row.schoolName}</p>
          )}
        </div>
      ),
      minWidth: "170px",
    },
    { name: "Paket", selector: (row: AdminPremiumOrder) => row.planName },
    {
      name: "Nominal",
      cell: (row: AdminPremiumOrder) => formatRupiah(row.amountIdr),
    },
    {
      name: "Status",
      cell: (row: AdminPremiumOrder) => (
        <StatusBadge label={STATUS_LABEL[row.status]} tone={STATUS_TONE[row.status]} />
      ),
    },
    {
      name: "Penyedia",
      cell: (row: AdminPremiumOrder) => (
        <div>
          <p className="text-xs font-semibold">{row.gateway || "-"}</p>
          <p className="break-all text-[11px] text-slate-400">
            {row.gatewayOrderId || "-"}
          </p>
        </div>
      ),
      minWidth: "190px",
    },
    {
      name: "Premium",
      cell: (row: AdminPremiumOrder) =>
        row.status === "paid" ? (
          <div className="text-xs">
            <p>{formatJakartaDateTime(row.activatedFrom)}</p>
            <p className="text-slate-400">
              s.d. {formatJakartaDateTime(row.activatedUntil)}
            </p>
          </div>
        ) : (
          "-"
        ),
      minWidth: "190px",
    },
    {
      name: "Aksi",
      cell: (row: AdminPremiumOrder) =>
        row.studentId ? (
          // Refund manual: kurangi atau cabut premium siswa di Kelola Premium.
          <Link
            href={`/premium?tab=student&student_id=${encodeURIComponent(row.studentId)}`}
            className="text-xs font-bold text-[#203A5B] underline"
          >
            Atur premium siswa
          </Link>
        ) : null,
      minWidth: "150px",
    },
  ];

  // Filter student_id, school_id, plan_id memakai id angka (kontrak).
  const studentIdInvalid =
    draft.studentId.trim() !== "" && !/^\d+$/.test(draft.studentId.trim());
  const apply = () => {
    if (studentIdInvalid) return;
    setApplied({ ...draft, studentId: draft.studentId.trim() });
    setPage(1);
  };
  const reset = () => {
    setDraft(EMPTY);
    setApplied(EMPTY);
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <MainSelect
          id="order-status"
          name="status"
          label="Status"
          value={draft.status}
          options={STATUS_OPTIONS}
          onChange={(event) =>
            setDraft({ ...draft, status: event.target.value as OrderFilters["status"] })
          }
        />
        <MainSelect
          id="order-school"
          name="school"
          label="Sekolah"
          value={draft.schoolId}
          options={[
            { label: "Semua sekolah", value: "" },
            ...schools.map((s) => ({ label: s.name, value: s.id })),
          ]}
          onChange={(event) => setDraft({ ...draft, schoolId: event.target.value })}
        />
        <MainSelect
          id="order-plan"
          name="plan"
          label="Paket"
          value={draft.planId}
          options={[
            { label: "Semua paket", value: "" },
            ...plans.map((p) => ({ label: p.name, value: p.id })),
          ]}
          onChange={(event) => setDraft({ ...draft, planId: event.target.value })}
        />
        <TextInput
          id="order-student"
          name="student_id"
          label="ID siswa (angka)"
          required={false}
          hint={studentIdInvalid ? "ID siswa harus berupa angka." : undefined}
          value={draft.studentId}
          onChange={(event) => setDraft({ ...draft, studentId: event.target.value })}
        />
        <TextInput
          id="order-from"
          name="created_from"
          type="date"
          label="Dibuat dari (UTC)"
          required={false}
          value={draft.createdFrom}
          onChange={(event) => setDraft({ ...draft, createdFrom: event.target.value })}
        />
        <TextInput
          id="order-to"
          name="created_to"
          type="date"
          label="Dibuat sampai (UTC)"
          required={false}
          value={draft.createdTo}
          onChange={(event) => setDraft({ ...draft, createdTo: event.target.value })}
        />
      </div>
      <div className="flex gap-3">
        <PrimaryButton
          label="Terapkan Filter"
          fullWidth={false}
          disabled={studentIdInvalid}
          onClick={apply}
        />
        <div className="w-32">
          <OutlineButton label="Reset" onClick={reset} />
        </div>
      </div>

      {result?.error && <ErrorAlert message={result.error} />}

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
            Tidak ada pesanan yang cocok.
          </p>
        }
      />
    </div>
  );
}

export default OrdersPanel;
