import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Halaman Siswa memuat kartu QR (kunci masuk siswa). Kartu hanya ada di memori
  // halaman dan tidak pernah ada di HTML, tetapi halaman ini tetap diminta tidak
  // di-cache (FE-QR-005).
  async headers() {
    return [
      {
        source: "/students",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
    ];
  },
};

export default nextConfig;
