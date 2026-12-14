import { Suspense } from "react";
import DashboardLayout from "@/layout/DashboardLayout";
import PremiumManager from "@/components/features/premium/PremiumManager";

const PremiumPage = () => {
  return (
    <DashboardLayout pageName="Kelola Premium">
      {/* useSearchParams di PremiumManager butuh Suspense saat build. */}
      <Suspense fallback={null}>
        <PremiumManager />
      </Suspense>
    </DashboardLayout>
  );
};

export default PremiumPage;
