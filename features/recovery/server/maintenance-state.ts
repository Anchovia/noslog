import "server-only";
// 점검 상태를 DB에서 읽는 일은 lib/db를 불러올 때 등록됩니다. 점검 화면을 그리는 쪽에서도 같은 읽기를 쓰도록 먼저 불러옵니다.
import "@/lib/db";

export { getMaintenanceState } from "@/lib/maintenance-state";
