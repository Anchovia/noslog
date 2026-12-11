import AdminDashboard from "@/features/admin/components/admin-dashboard";
import { getAdminDashboard } from "@/features/admin/server/admin-dashboard-service";
import { parseDashboardParams } from "@/features/admin/dashboard-params";
import { requireAdmin } from "@/lib/admin";

// 관리자 첫 화면은 대시보드입니다. 기간과 그래프 지표는 주소로 바꿉니다(기본은 7일, 방문자)
export default async function AdminPage({
    searchParams,
}: {
    searchParams: Promise<{ range?: string; metric?: string }>;
}) {
    await requireAdmin();
    const data = await getAdminDashboard(
        parseDashboardParams(await searchParams)
    );
    return <AdminDashboard data={data} />;
}
