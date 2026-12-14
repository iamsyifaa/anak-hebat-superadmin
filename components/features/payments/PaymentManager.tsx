"use client";

import { useState } from "react";
import MainCard from "@/components/ui/Card/MainCard";
import PlansPanel from "./PlansPanel";
import OrdersPanel from "./OrdersPanel";

const TABS = [
  { id: "orders", label: "Pesanan" },
  { id: "plans", label: "Paket" },
] as const;

// Pembayaran premium: daftar pesanan (cek pembayaran bermasalah) dan kelola
// paket. Penyedia pembayaran: Midtrans; harga dan paket dikelola di sini.
function PaymentManager() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("orders");

  return (
    <MainCard>
      <div className="space-y-5">
        <div className="flex gap-2 rounded-2xl bg-slate-100 p-1">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex-1 rounded-xl px-3 py-2 text-sm font-black transition ${
                tab === item.id
                  ? "bg-white text-[#203A5B] shadow-sm"
                  : "text-slate-500 hover:text-[#203A5B]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        {tab === "orders" ? <OrdersPanel /> : <PlansPanel />}
      </div>
    </MainCard>
  );
}

export default PaymentManager;
