import DashboardLayout from "@/layout/DashboardLayout";
import StudentAdminManager from "@/components/features/students/StudentAdminManager";

const StudentsPage = () => {
  return (
    <DashboardLayout pageName="Siswa">
      <StudentAdminManager />
    </DashboardLayout>
  );
};

export default StudentsPage;
