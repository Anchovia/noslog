import "server-only";

import { getMaintenanceConfig } from "@/lib/maintenance-config";

// 점검 상태를 DB 설정 행(maintenance_state)과 환경변수에서 읽습니다. 둘 중 하나라도 켜져 있으면 점검입니다.
// DB 값은 프로세스 메모리에 짧게 캐시하고, 만료 뒤 첫 요청이 읽을 때 동시 요청은 한 번의 읽기를 나눠 씁니다.
// 환경변수(MAINTENANCE_MODE 등)는 DB를 못 읽을 때를 위한 비상용으로 남겨 둡니다.

export interface MaintenanceRow {
    enabled: boolean;
    expectedEndAt: Date | null;
    updatedAt: Date | null;
    retryAfterSeconds: number | null;
}

export type MaintenanceRowLoader = () => Promise<MaintenanceRow | null>;

// 반영 지연의 상한이자 DB 읽기 간격입니다. 프로세스마다 이 간격에 한 번만 읽습니다.
export const MAINTENANCE_STATE_TTL_MS = 5_000;
// DB가 응답하지 않아도 요청이 이 시간보다 오래 막히지 않게 합니다.
export const MAINTENANCE_STATE_READ_TIMEOUT_MS = 2_000;

function envActive(env: Record<string, string | undefined>) {
    return env.MAINTENANCE_MODE?.toLowerCase() === "true";
}

// DB 행을 환경변수와 같은 꼴로 바꿔 getMaintenanceConfig의 검증(지난 끝 시각과 미래 갱신 시각 버리기)을 그대로 씁니다.
function rowToEnv(row: MaintenanceRow) {
    return {
        MAINTENANCE_EXPECTED_END_AT: row.expectedEndAt?.toISOString(),
        MAINTENANCE_UPDATED_AT: row.updatedAt?.toISOString(),
        MAINTENANCE_RETRY_AFTER_SECONDS:
            row.retryAfterSeconds === null
                ? undefined
                : String(row.retryAfterSeconds),
    };
}

export function resolveMaintenanceState(
    row: MaintenanceRow | null | undefined,
    env: Record<string, string | undefined> = process.env,
    now = new Date()
) {
    const dbActive = row?.enabled === true;
    return {
        active: dbActive || envActive(env),
        // DB가 켜져 있으면 DB 값을, 아니면 환경변수 값을 보입니다.
        ...getMaintenanceConfig(dbActive && row ? rowToEnv(row) : env, now),
    };
}

interface CacheOptions {
    ttlMs?: number;
    timeoutMs?: number;
    now?: () => number;
    env?: Record<string, string | undefined>;
    onError?: (error: unknown) => void;
}

export function createMaintenanceStateCache(options: CacheOptions = {}) {
    const ttlMs = options.ttlMs ?? MAINTENANCE_STATE_TTL_MS;
    const timeoutMs = options.timeoutMs ?? MAINTENANCE_STATE_READ_TIMEOUT_MS;
    const clock = options.now ?? Date.now;
    const getEnv = () => options.env ?? process.env;
    const onError =
        options.onError ??
        ((error: unknown) => {
            // 연결 주소와 비밀값이 오류 글에 섞일 수 있어 오류 이름만 남깁니다.
            console.error(
                JSON.stringify({
                    level: "error",
                    timestamp: new Date().toISOString(),
                    event: "maintenance_state_read_failed",
                    errorName:
                        error instanceof Error ? error.name : typeof error,
                })
            );
        });

    let loader: MaintenanceRowLoader | null = null;
    // undefined는 아직 읽은 값이 없다는 뜻이고 null은 행이 없다는 뜻입니다.
    let row: MaintenanceRow | null | undefined;
    let attemptedAt: number | null = null;
    let inflight: Promise<void> | null = null;

    function isStale() {
        return attemptedAt === null || clock() - attemptedAt >= ttlMs;
    }

    function refresh(): Promise<void> {
        if (!loader) return Promise.resolve();
        if (inflight) return inflight;
        const load = loader;
        inflight = (async () => {
            let timer: ReturnType<typeof setTimeout> | undefined;
            try {
                const timeout = new Promise<never>((_, reject) => {
                    timer = setTimeout(
                        () => reject(new Error("maintenance read timeout")),
                        timeoutMs
                    );
                });
                row = await Promise.race([load(), timeout]);
            } catch (error) {
                // 마지막으로 읽은 값을 그대로 둡니다. 읽은 값이 없으면 환경변수만 봅니다.
                onError(error);
            } finally {
                clearTimeout(timer);
                // 실패해도 다음 읽기는 TTL 뒤입니다. 장애 중에 요청마다 DB를 두드리지 않습니다.
                attemptedAt = clock();
                inflight = null;
            }
        })();
        return inflight;
    }

    return {
        setLoader(next: MaintenanceRowLoader | null) {
            loader = next;
            row = undefined;
            attemptedAt = null;
            inflight = null;
        },
        // 만료됐으면 읽기를 기다린 뒤 지금 상태를 돌려줍니다.
        async get(now = new Date()) {
            if (loader && isStale()) await refresh();
            return resolveMaintenanceState(row, getEnv(), now);
        },
        // DB 연결을 고르는 동기 코드용입니다. 기다리지 않고 만료됐으면 읽기만 시작합니다.
        peekActive() {
            if (loader && isStale()) void refresh();
            return row?.enabled === true || envActive(getEnv());
        },
    };
}

const globalForMaintenance = globalThis as unknown as {
    maintenanceStateCache: ReturnType<typeof createMaintenanceStateCache>;
};

// 개발 중 모듈이 다시 실행돼도 캐시를 하나만 둡니다.
export const maintenanceState = (globalForMaintenance.maintenanceStateCache ??=
    createMaintenanceStateCache());

export function getMaintenanceState() {
    return maintenanceState.get();
}
