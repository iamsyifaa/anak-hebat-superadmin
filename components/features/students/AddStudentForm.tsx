"use client";

import { SyntheticEvent, useRef, useState } from "react";
import { createStudentApi, studentErrorMessage } from "@/lib/api/studentAdminApi";
import type { StudentGender } from "@/lib/types/studentAdminType";
import TextInput from "@/components/ui/Input/TextInput";
import MainSelect from "@/components/ui/Select/MainSelect";
import PrimaryButton from "@/components/ui/Button/PrimaryButton";
import ErrorAlert from "@/components/ui/Alert/ErrorAlert";
import RombelPicker from "./RombelPicker";

// Super Admin hanya boleh membuat dan mengimpor siswa: tidak ada ubah, pindah
// kelas, nonaktif, lulus, atau reset password.
function AddStudentForm() {
  const [rombelId, setRombelId] = useState("");
  const [name, setName] = useState("");
  const [nisn, setNisn] = useState("");
  const [gender, setGender] = useState<StudentGender>("laki-laki");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<string | null>(null);
  // Penjaga klik ganda; tanpa retry otomatis.
  const submitting = useRef(false);

  const valid = Boolean(rombelId && name.trim() && nisn.trim());

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    if (!valid || submitting.current) return;
    submitting.current = true;
    setSaving(true);
    setError(null);
    setCreated(null);
    try {
      const student = await createStudentApi({ rombelId, name, nisn, gender });
      setCreated(student.name || name.trim());
      setName("");
      setNisn("");
    } catch (err) {
      setError(studentErrorMessage(err));
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="max-w-lg space-y-4">
      {error && <ErrorAlert message={error} onClose={() => setError(null)} />}
      {created && (
        <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700">
          Siswa {created} berhasil ditambahkan.
        </p>
      )}
      <RombelPicker rombelId={rombelId} onChange={setRombelId} />
      <TextInput
        id="student-name"
        name="name"
        label="Nama lengkap"
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <TextInput
        id="student-nisn"
        name="nisn"
        label="NISN"
        value={nisn}
        onChange={(event) => setNisn(event.target.value)}
      />
      <MainSelect
        id="student-gender"
        name="gender"
        label="Jenis kelamin"
        value={gender}
        options={[
          { label: "Laki-laki", value: "laki-laki" },
          { label: "Perempuan", value: "perempuan" },
        ]}
        onChange={(event) => setGender(event.target.value as StudentGender)}
      />
      <PrimaryButton
        type="submit"
        loading={saving}
        disabled={!valid}
        label="Tambah Siswa"
      />
    </form>
  );
}

export default AddStudentForm;
