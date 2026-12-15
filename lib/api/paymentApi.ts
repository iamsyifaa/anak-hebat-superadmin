import { apiRequest, ApiError } from "@/lib/api/client";
import { envConfig } from "@/lib/config/envConfig";
import { asRec, pick, toList, toNum, toStr, type Rec } from "@/lib/api/mappers";
import type {
  AdminPremiumOrder,
  OrderFilters,
  PlanInput,
  PremiumOrderStatus,
  PremiumPlan,
} from "@/lib/types/paymentType";

// Super Admin (Handoff FE v2, bagian 4.7):
//   GET   /premium/plans              semua paket (termasuk nonaktif), tanpa paginasi
//   POST  /premium/plans              {code, name, duration_days, price_idr, is_active?} -> 201
//   PATCH /premium/plans/{id}         hanya name, duration_days, price_idr, is_active
//                                     (code dan field lain = 422 protected_field);
//                                     berlaku untuk pesanan BARU saja
//   GET   /premium/orders             semua pesanan; filter status, student_id,
//                                     school_id, plan_id, created_from, created_to
//                                     (YYYY-MM-DD, UTC), page, per_page (maks 100)
// Tidak menampilkan rahasia penyedia; hanya gateway dan gateway_order_id.
const guardMock = () => {
  if (envConfig.useMockApi)
    throw new ApiError(
      0,
      "mock_unsupported",
      "Pembayaran belum tersedia di mode demo. Gunakan backend uji.",
    );
};

const STATUSES: PremiumOrderStatus[] = ["pending", "paid", "expired", "failed"];

const mapPlan = (raw: Rec): PremiumPlan => ({
  id: toStr(raw.id),
  code: toStr(raw.code),
  name: toStr(raw.name),
  durationDays: toNum(raw.duration_days),
  priceIdr: toNum(raw.price_idr),
  isActive: raw.is_active !== false,
});

const mapOrder = (raw: Rec): AdminPremiumOrder => {
  const student = asRec(raw.student);
  const plan = asRec(raw.plan);
  const status = toStr(raw.status).toLowerCase() as PremiumOrderStatus;
  return {
    id: toStr(raw.id),
    planName: toStr(plan.name),
    durationDays: toNum(raw.duration_days),
    amountIdr: toNum(raw.amount_idr),
    status: STATUSES.includes(status) ? status : "pending",
    studentId: toStr(pick(student, "id") ?? raw.student_id),
    // Kontrak: student = {id, name, nisn, school: {id, name}}.
    studentName: toStr(pick(student, "name", "fullname")),
    studentNisn: toStr(student.nisn),
    schoolName: toStr(asRec(student.school).name),
    gateway: toStr(raw.gateway),
    gatewayOrderId: toStr(raw.gateway_order_id),
    createdAt: toStr(raw.created_at),
    paidAt: toStr(raw.paid_at) || undefined,
    activatedFrom: toStr(raw.activated_from) || undefined,
    activatedUntil: toStr(raw.activated_until) || undefined,
  };
};

export const getPlansApi = async (): Promise<PremiumPlan[]> => {
  guardMock();
  const { data } = await apiRequest<unknown>("/premium/plans");
  return toList(data).map(mapPlan);
};

export const createPlanApi = async (input: PlanInput): Promise<PremiumPlan> => {
  guardMock();
  const { data } = await apiRequest<unknown>("/premium/plans", {
    method: "POST",
    body: {
      code: input.code,
      name: input.name,
      duration_days: input.durationDays,
      price_idr: input.priceIdr,
      is_active: input.isActive,
    },
  });
  return mapPlan(asRec(data));
};

// Hanya field yang berubah dikirim; code tidak pernah dikirim.
export const updatePlanApi = async (
  id: string,
  changes: Partial<Omit<PlanInput, "code">>,
): Promise<PremiumPlan> => {
  guardMock();
  const body: Record<string, unknown> = {};
  if (changes.name !== undefined) body.name = changes.name;
  if (changes.durationDays !== undefined)
    body.duration_days = changes.durationDays;
  if (changes.priceIdr !== undefined) body.price_idr = changes.priceIdr;
  if (changes.isActive !== undefined) body.is_active = changes.isActive;
  const { data } = await apiRequest<unknown>(`/premium/plans/${id}`, {
    method: "PATCH",
    body,
  });
  return mapPlan(asRec(data));
};

export const getOrdersApi = async (
  filters: OrderFilters,
  page: number,
  perPage: number,
): Promise<{ orders: AdminPremiumOrder[]; total: number }> => {
  guardMock();
  const { data, meta } = await apiRequest<unknown>("/premium/orders", {
    query: {
      page,
      per_page: perPage,
      status: filters.status,
      student_id: filters.studentId.trim(),
      school_id: filters.schoolId,
      plan_id: filters.planId,
      created_from: filters.createdFrom,
      created_to: filters.createdTo,
    },
  });
  const orders = toList(data).map(mapOrder);
  return { orders, total: meta?.total ?? orders.length };
};
