import "server-only";

// 구현은 lib/maintenance-config에 있습니다. DB 연결을 고르는 lib/db가 같은 규칙을 써야 해서 옮겼습니다.
export { getMaintenanceConfig } from "@/lib/maintenance-config";
