// Paket dan pesanan premium untuk Super Admin (Handoff FE v2, bagian 4.7).
export interface PremiumPlan {
  id: string;
  code: string;
  name: string;
  durationDays: number;
  priceIdr: number;
  isActive: boolean;
}

export type PremiumOrderStatus = "pending" | "paid" | "expired" | "failed";

export interface AdminPremiumOrder {
  id: string;
  planName: string;
  durationDays: number;
  amountIdr: number;
  status: PremiumOrderStatus;
  studentId: string;
  studentName: string;
  studentNisn: string;
  schoolName: string;
  gateway: string;
  gatewayOrderId: string;
  createdAt: string;
  paidAt?: string;
  activatedFrom?: string;
  activatedUntil?: string;
}

export interface OrderFilters {
  status: "" | PremiumOrderStatus;
  studentId: string;
  schoolId: string;
  planId: string;
  createdFrom: string;
  createdTo: string;
}

export interface PlanInput {
  code?: string;
  name: string;
  durationDays: number;
  priceIdr: number;
  isActive: boolean;
}
