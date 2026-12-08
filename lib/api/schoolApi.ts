import { envConfig } from "@/lib/config/envConfig";
import { apiRequest, apiRequestAll, type ApiResult } from "@/lib/api/client";
import { asRec, pick, toNum, toStr, type Rec } from "@/lib/api/mappers";
import type {
  CreateSchoolInput,
  School,
  UpdateSchoolInput,
} from "@/lib/types/schoolType";
import {
  mockGetSchoolList,
  mockStoreSchool,
  mockUpdateSchool,
  unwrapMock,
} from "./mockData";

// Endpoint backend (khusus super admin): GET/POST /schools, GET /schools/{id},
// dan PATCH /schools/{id}. PATCH hanya menerima name, kecamatan, dan kabupaten
// (Tugas FE v1.7, DRAF); field lain (mis. address) membuat seluruh request
// ditolak 422 protected_field. Tidak ada DELETE sekolah.
const ENDPOINT = "/schools";

export interface ListParams {
  search: string;
  page: number;
  perPage: number;
}

const mapSchool = (
  raw: Rec,
  headmaster?: { id: string; name: string },
): School => ({
  id: toStr(raw.id),
  name: toStr(raw.name),
  address: toStr(raw.address) || undefined,
  kecamatan: toStr(raw.kecamatan) || undefined,
  kabupaten: toStr(raw.kabupaten) || undefined,
  logo: toStr(raw.logo) || undefined,
  headmasterName: headmaster?.name,
  headmasterAccountId: headmaster?.id,
  totalTeachers: toNum(pick(raw, "teachers_count")),
  totalStudents: toNum(pick(raw, "students_count")),
  createdAt: toStr(raw.created_at),
});

// Backend belum mendukung pencarian dan resource sekolah tidak memuat kepala
// sekolah. Jadi: ambil semua sekolah + semua kepala sekolah, gabungkan
// (kepala sekolah berstatus active), cari dan paginasi di frontend.
export const getSchoolListApi = async ({
  search,
  page,
  perPage,
}: ListParams): Promise<ApiResult<School[]>> => {
  if (envConfig.useMockApi) return unwrapMock(await mockGetSchoolList(search));

  const [schoolRows, headmasterRows] = await Promise.all([
    apiRequestAll(ENDPOINT),
    apiRequestAll("/headmasters").catch(() => [] as unknown[]),
  ]);

  const activeHeadmasterBySchool = new Map<
    string,
    { id: string; name: string }
  >();
  headmasterRows.map(asRec).forEach((row) => {
    if (toStr(row.status) !== "active") return;
    activeHeadmasterBySchool.set(toStr(row.school_id), {
      id: toStr(row.id),
      name: toStr(row.name),
    });
  });

  const keyword = search.trim().toLowerCase();
  const all = schoolRows
    .map(asRec)
    .map((row) => mapSchool(row, activeHeadmasterBySchool.get(toStr(row.id))))
    .filter(
      (school) => !keyword || school.name.toLowerCase().includes(keyword),
    );

  const size = Math.max(1, perPage);
  const start = (Math.max(1, page) - 1) * size;
  return {
    data: all.slice(start, start + size),
    meta: {
      page,
      per_page: size,
      total: all.length,
      total_pages: Math.max(1, Math.ceil(all.length / size)),
    },
  };
};

export const storeSchoolApi = async (
  input: CreateSchoolInput,
): Promise<ApiResult<School>> => {
  if (envConfig.useMockApi) {
    return unwrapMock(
      await mockStoreSchool(
        input.name,
        "SD",
        input.address ?? "",
        undefined,
        input.kecamatan,
        input.kabupaten,
      ),
    );
  }

  // Dengan logo: multipart/form-data. Aman diulang: bila penyimpanan gagal
  // (500), backend tidak menyimpan sekolah setengah jadi.
  let body: Record<string, unknown> | FormData = {
    name: input.name,
    address: input.address || undefined,
    kecamatan: input.kecamatan?.trim() || undefined,
    kabupaten: input.kabupaten?.trim() || undefined,
  };
  if (input.logo) {
    const form = new FormData();
    form.append("name", input.name);
    if (input.address) form.append("address", input.address);
    if (input.kecamatan?.trim()) form.append("kecamatan", input.kecamatan.trim());
    if (input.kabupaten?.trim()) form.append("kabupaten", input.kabupaten.trim());
    form.append("logo", input.logo);
    body = form;
  }
  const { data } = await apiRequest<unknown>(ENDPOINT, {
    method: "POST",
    body,
  });
  return { data: mapSchool(asRec(data)) };
};

// PATCH hanya mengirim field yang diubah, dan hanya name/kecamatan/kabupaten
// (BUKAN seluruh isi form: address dkk membuat request ditolak 422
// protected_field). Mengosongkan kecamatan/kabupaten dikirim sebagai null
// supaya nilainya terhapus.
export const updateSchoolApi = async (
  id: string,
  input: UpdateSchoolInput,
): Promise<ApiResult<School>> => {
  if (envConfig.useMockApi) {
    return unwrapMock(await mockUpdateSchool(id, input));
  }

  const body: Record<string, string | null> = {};
  if (input.name !== undefined) body.name = input.name;
  if (input.kecamatan !== undefined) body.kecamatan = input.kecamatan.trim() || null;
  if (input.kabupaten !== undefined) body.kabupaten = input.kabupaten.trim() || null;

  const { data } = await apiRequest<unknown>(`${ENDPOINT}/${id}`, {
    method: "PATCH",
    body,
  });
  return { data: mapSchool(asRec(data)) };
};
