"use client";

import { SyntheticEvent, useEffect, useState } from "react";
import { getErrorMessage } from "@/lib/api/client";
import {
  createPlanApi,
  getPlansApi,
  updatePlanApi,
} from "@/lib/api/paymentApi";
import type { PremiumPlan } from "@/lib/types/paymentType";
import StatusBadge from "@/components/ui/Badge/StatusBadge";
import TextInput from "@/components/ui/Input/TextInput";
import PrimaryButton from "@/components/ui/Button/PrimaryButton";
import ErrorAlert from "@/components/ui/Alert/ErrorAlert";
import EditModal from "@/components/ui/Modal/EditModal";
import { formatRupiah } from "@/lib/utils/formatRupiah";

type Editing = { mode: "create" } | { mode: "edit"; plan: PremiumPlan };

function PlanForm({
  editing,
  onSaved,
}: {
  editing: Editing;
  onSaved: (plan: PremiumPlan) => void;
}) {
  const plan = editing.mode === "edit" ? editing.plan : null;
  const [code, setCode] = useState("");
  const [name, setName] = useState(plan?.name ?? "");
  const [days, setDays] = useState(plan ? String(plan.durationDays) : "");
  const [price, setPrice] = useState(plan ? String(plan.priceIdr) : "");
  const [active, setActive] = useState(plan?.isActive ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const daysNum = Number(days);
  const priceNum = Number(price);
  const valid =
    name.trim() &&
    Number.isInteger(daysNum) &&
    daysNum > 0 &&
    Number.isInteger(priceNum) &&
    priceNum >= 0 &&
    (plan || code.trim());

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    if (!valid || saving) return;
    setSaving(true);
    setError(null);
    try {
      if (plan) {
        // Hanya field yang berubah (code tidak pernah dikirim).
        const changes: Parameters<typeof updatePlanApi>[1] = {};
        if (name.trim() !== plan.name) changes.name = name.trim();
        if (daysNum !== plan.durationDays) changes.durationDays = daysNum;
        if (priceNum !== plan.priceIdr) changes.priceIdr = priceNum;
        if (active !== plan.isActive) changes.isActive = active;
        if (Object.keys(changes).length === 0) {
          onSaved(plan);
          return;
        }
        onSaved(await updatePlanApi(plan.id, changes));
      } else {
        onSaved(
          await createPlanApi({
            code: code.trim(),
            name: name.trim(),
            durationDays: daysNum,
            priceIdr: priceNum,
            isActive: active,
          }),
        );
      }
    } catch (err) {
      setError(getErrorMessage(err, "Gagal menyimpan paket."));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <ErrorAlert message={error} onClose={() => setError(null)} />}
      {!plan && (
        <TextInput
          id="plan-code"
          name="code"
          label="Kode paket"
          placeholder="Mis. monthly"
          value={code}
          onChange={(event) => setCode(event.target.value)}
          hint="Kode tidak bisa diubah setelah paket dibuat."
        />
      )}
      <TextInput
        id="plan-name"
        name="name"
        label="Nama paket"
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <TextInput
        id="plan-days"
        name="duration_days"
        label="Durasi (hari)"
        value={days}
        onChange={(event) => setDays(event.target.value)}
        hint="Mis. 30 untuk bulanan, 365 untuk tahunan."
      />
      <TextInput
        id="plan-price"
        name="price_idr"
        label="Harga (Rupiah)"
        value={price}
        onChange={(event) => setPrice(event.target.value)}
        hint={
          Number.isInteger(priceNum) && price
            ? formatRupiah(priceNum)
            : "Angka bulat, tanpa titik."
        }
      />
      <label className="flex items-center gap-2 text-sm font-bold text-[#203A5B]">
        <input
          type="checkbox"
          checked={active}
          onChange={(event) => setActive(event.target.checked)}
          className="h-4 w-4"
        />
        Paket aktif (tampil untuk siswa)
      </label>
      {plan && (
        <p className="text-xs font-semibold text-slate-500">
          Perubahan nama, durasi, dan harga hanya berlaku untuk pesanan baru.
        </p>
      )}
      <PrimaryButton
        type="submit"
        loading={saving}
        disabled={!valid}
        label="Simpan Paket"
      />
    </form>
  );
}

function PlansPanel() {
  const [plans, setPlans] = useState<PremiumPlan[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);

  useEffect(() => {
    let cancelled = false;
    getPlansApi()
      .then((rows) => {
        if (!cancelled) setPlans(rows);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Gagal memuat paket."));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSaved = (saved: PremiumPlan) => {
    setPlans((rows) => {
      const list = rows ?? [];
      return list.some((row) => row.id === saved.id)
        ? list.map((row) => (row.id === saved.id ? saved : row))
        : [...list, saved].sort((a, b) => a.durationDays - b.durationDays);
    });
    setEditing(null);
  };

  return (
    <div className="space-y-4">
      {error && <ErrorAlert message={error} onClose={() => setError(null)} />}
      <div className="flex justify-end">
        <PrimaryButton
          label="Tambah Paket"
          fullWidth={false}
          onClick={() => setEditing({ mode: "create" })}
        />
      </div>

      {!plans && !error && (
        <p className="text-sm font-semibold text-slate-400">Memuat paket...</p>
      )}
      {plans && plans.length === 0 && (
        <p className="text-sm font-semibold text-slate-400">
          Belum ada paket.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {plans?.map((plan) => (
          <div
            key={plan.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 p-4"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-black text-[#203A5B]">{plan.name}</p>
                <StatusBadge
                  label={plan.isActive ? "Aktif" : "Nonaktif"}
                  tone={plan.isActive ? "active" : "inactive"}
                />
              </div>
              <p className="mt-0.5 text-xs font-semibold text-slate-500">
                Kode {plan.code} · {plan.durationDays} hari
              </p>
              <p className="mt-2 text-xl font-black text-[#203A5B]">
                {formatRupiah(plan.priceIdr)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditing({ mode: "edit", plan })}
              className="mt-3 self-start rounded-lg bg-[#203A5B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#162d47]"
            >
              Ubah
            </button>
          </div>
        ))}
      </div>

      {editing && (
        <EditModal
          title={editing.mode === "create" ? "Tambah Paket" : "Ubah Paket"}
          onClose={() => setEditing(null)}
        >
          <PlanForm editing={editing} onSaved={handleSaved} />
        </EditModal>
      )}
    </div>
  );
}

export default PlansPanel;
