import DashboardLayout from "@/layout/DashboardLayout";
import PremiumManager from "@/components/features/premium/PremiumManager";

const PremiumPage = () => {
  return (
    <DashboardLayout pageName="Kelola Premium">
      <PremiumManager />
    </DashboardLayout>
  );
};

export default PremiumPage;
