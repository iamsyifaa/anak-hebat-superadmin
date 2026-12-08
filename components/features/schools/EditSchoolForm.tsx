"use client";

import { SyntheticEvent, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/redux/store";
import {
  clearSchoolMessage,
  updateSchool,
} from "@/redux/features/school/schoolSlice";
import { School, UpdateSchoolInput } from "@/lib/types/schoolType";
import TextInput from "@/components/ui/Input/TextInput";
import PrimaryButton from "@/components/ui/Button/PrimaryButton";
import ErrorAlert from "@/components/ui/Alert/ErrorAlert";

interface Props {
  school: School;
  onSuccess: () => void;
}

// PATCH /schools/{id} hanya menerima name, kecamatan, dan kabupaten. Form ini
// sengaja hanya mengirim field yang berubah (bukan seluruh isi form): field
// lain seperti address membuat seluruh request ditolak 422 protected_field.
// Mengosongkan kecamatan/kabupaten = menghapus nilainya.
function EditSchoolForm({ school, onSuccess }: Props) {
  const dispatch = useDispatch<AppDispatch>();
  const { loading, error } = useSelector((state: RootState) => state.school);
  const [name, setName] = useState(school.name);
  const [kecamatan, setKecamatan] = useState(school.kecamatan ?? "");
  const [kabupaten, setKabupaten] = useState(school.kabupaten ?? "");

  useEffect(() => {
    dispatch(clearSchoolMessage());
  }, [dispatch]);

  const changes: UpdateSchoolInput = {};
  if (name.trim() !== school.name) changes.name = name.trim();
  if (kecamatan.trim() !== (school.kecamatan ?? ""))
    changes.kecamatan = kecamatan.trim();
  if (kabupaten.trim() !== (school.kabupaten ?? ""))
    changes.kabupaten = kabupaten.trim();
  const hasChanges = Object.keys(changes).length > 0;

  const handleSubmit = async (event: SyntheticEvent) => {
    event.preventDefault();
    if (!hasChanges) return;
    dispatch(clearSchoolMessage());
    const result = await dispatch(updateSchool({ id: school.id, ...changes }));
    if (updateSchool.fulfilled.match(result)) onSuccess();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <ErrorAlert
          message={error}
          onClose={() => dispatch(clearSchoolMessage())}
        />
      )}
      <TextInput
        id="school-edit-name"
        name="name"
        label="Nama Sekolah"
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <TextInput
        id="school-edit-kecamatan"
        name="kecamatan"
        label="Kecamatan (opsional)"
        placeholder="Mis. Lembang"
        value={kecamatan}
        required={false}
        onChange={(event) => setKecamatan(event.target.value)}
      />
      <TextInput
        id="school-edit-kabupaten"
        name="kabupaten"
        label="Kabupaten/Kota (opsional)"
        placeholder="Mis. Kabupaten Bandung Barat"
        value={kabupaten}
        required={false}
        onChange={(event) => setKabupaten(event.target.value)}
      />
      <p className="text-xs font-semibold text-slate-500">
        Tulis kabupaten/kota lengkap dengan jenisnya, mis. &quot;Kabupaten
        Bandung&quot; atau &quot;Kota Bandung&quot;. Kecamatan dan kabupaten
        dicetak di kartu QR siswa; kosongkan untuk menghapus.
      </p>
      <p className="text-xs font-semibold text-slate-500">
        Alamat dan logo tidak bisa diubah setelah sekolah dibuat.
      </p>

      <PrimaryButton
        type="submit"
        loading={loading}
        disabled={!name.trim() || !hasChanges}
        label="Simpan Perubahan"
      />
    </form>
  );
}

export default EditSchoolForm;
