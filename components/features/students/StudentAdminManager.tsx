"use client";

import { useState } from "react";
import MainCard from "@/components/ui/Card/MainCard";
import AddStudentForm from "./AddStudentForm";
import ImportPanel from "./ImportPanel";
import AdminStudentList from "./AdminStudentList";
import QrCardsPanel from "./QrCardsPanel";

const TABS = [
  { id: "list", label: "Daftar Siswa" },
  { id: "add", label: "Tambah Siswa" },
  { id: "import", label: "Import Siswa" },
  { id: "cards", label: "Kartu QR" },
] as const;

function StudentAdminManager() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("list");

  return (
    <MainCard>
      <div className="space-y-5">
        <p className="text-sm font-semibold text-slate-500">
          Super Admin bisa melihat daftar siswa, menambah, mengimpor siswa, dan membuat kartu QR. Mengubah data,
          memindah kelas, menonaktifkan, meluluskan, dan mereset password
          dilakukan oleh guru.
        </p>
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
        {tab === "list" && <AdminStudentList />}
        {tab === "add" && <AddStudentForm />}
        {tab === "import" && <ImportPanel />}
        {tab === "cards" && <QrCardsPanel />}
      </div>
    </MainCard>
  );
}

export default StudentAdminManager;
