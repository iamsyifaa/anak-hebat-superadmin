import DashboardLayout from "@/layout/DashboardLayout";
import PaymentManager from "@/components/features/payments/PaymentManager";

const PaymentsPage = () => {
  return (
    <DashboardLayout pageName="Pembayaran Premium">
      <PaymentManager />
    </DashboardLayout>
  );
};

export default PaymentsPage;
