import "server-only";

import { createHash } from "node:crypto";

import type { Prisma } from "@prisma/client";
import { z } from "zod";

import { updateMusic } from "@/features/music/server/update-music";
import { notifyAdminTodo } from "@/features/social/server/admin-alert";
import type {
    BemaniMusicCatalogInput,
    SyncMusicInput,
} from "@/features/sync/schemas/sync-request-schema";
import { lockInTransaction } from "@/lib/daily-limit";
import db from "@/lib/db";
import { logServerError } from "@/lib/observability/server";

const difficultySchema = z.enum(["Normal", "Hard", "Expert", "Real"]);
// 일반 사용자 동기화가 새로 만드는 곡 후보의 상한은 동기화 한 번당, 사람별 24시간당으로 둡니다.
const NEW_CANDIDATES_PER_SYNC = 20;
const NEW_CANDIDATES_PER_DAY = 100;
const CANDIDATE_WINDOW_MS = 24 * 60 * 60 * 1000;
// 검토 대기 후보 전체에도 상한을 둬서 계정을 여럿 써도 표가 끝없이 자라지 않게 합니다. 전곡이 한꺼번에 바뀌어도 들어가는 크기입니다.
const MAX_PENDING_CANDIDATES = 1000;
// 한 사람이 전체 상한을 혼자 채우지 못하게 막습니다.
const MAX_PENDING_CANDIDATES_PER_SUBMITTER = 200;
const difficultyOrder = new Map(
    ["Normal", "Hard", "Expert", "Real"].map((difficulty, index) => [
        difficulty,
        index,
    ])
);

export const musicCatalogSnapshotSchema = z.object({
    musicIndex: z.string().min(1).max(128),
    title: z.string().min(1).max(256),
    titleKana: z.string().min(1).max(256),
    artist: z.string().max(256).nullable(),
    category: z.string().min(1).max(128),
    categoryShort: z.string().min(1).max(128),
    description: z.string().max(5_000).nullable(),
    license: z.string().max(5_000),
    unlockType: z.number().int(),
    charts: z
        .array(
            z.object({
                difficulty: difficultySchema,
                level: z.number().int().min(1).max(14),
            })
        )
        .min(1)
        .max(4),
});

export type MusicCatalogSnapshot = z.infer<typeof musicCatalogSnapshotSchema>;

interface DetectedCatalogUpdate {
    input: SyncMusicInput;
    payload: MusicCatalogSnapshot;
    beforeSnapshot: MusicCatalogSnapshot | null;
    fingerprint: string;
}

function sortCharts<T extends { difficulty: string }>(charts: T[]) {
    return [...charts].sort(
        (left, right) =>
            (difficultyOrder.get(left.difficulty) ?? 99) -
            (difficultyOrder.get(right.difficulty) ?? 99)
    );
}

function createMusicCatalogSnapshot(
    input: BemaniMusicCatalogInput
): MusicCatalogSnapshot {
    return {
        musicIndex: input["@index"],
        title: input.title,
        titleKana: input.title_kana,
        artist: input.artist,
        category: input.category,
        categoryShort: input.category_short,
        description: input.description,
        license: input.license,
        unlockType: input.unlock_type,
        charts: sortCharts(
            input.sheet.map((chart) => ({
                difficulty: difficultySchema.parse(chart.difficulty),
                level: chart.level,
            }))
        ),
    };
}

function storedMusicSnapshot(music: {
    index: string;
    title: string;
    titleKana: string;
    artist: string | null;
    category: string;
    categoryShort: string;
    description: string | null;
    license: string | null;
    unlockType: number | null;
    charts: { difficulty: string; level: number }[];
}): MusicCatalogSnapshot {
    return {
        musicIndex: music.index,
        title: music.title,
        titleKana: music.titleKana,
        artist: music.artist,
        category: music.category,
        categoryShort: music.categoryShort,
        description: music.description,
        license: music.license ?? "",
        unlockType: music.unlockType ?? 0,
        charts: sortCharts(
            music.charts.map((chart) => ({
                difficulty: difficultySchema.parse(chart.difficulty),
                level: chart.level,
            }))
        ),
    };
}

function hasCatalogDifference(
    before: MusicCatalogSnapshot | null,
    payload: MusicCatalogSnapshot
) {
    if (!before) return true;

    for (const key of [
        "title",
        "titleKana",
        "artist",
        "category",
        "categoryShort",
        "description",
        "license",
        "unlockType",
    ] as const) {
        if (before[key] !== payload[key]) return true;
    }

    const storedCharts = new Map(
        before.charts.map((chart) => [chart.difficulty, chart.level])
    );
    return payload.charts.some(
        (chart) => storedCharts.get(chart.difficulty) !== chart.level
    );
}

function catalogFingerprint(payload: MusicCatalogSnapshot) {
    return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

async function detectCatalogUpdates(
    music: SyncMusicInput[]
): Promise<DetectedCatalogUpdate[]> {
    const indexes = [...new Set(music.map((item) => item["@index"]))];
    const stored = await db.music.findMany({
        where: { index: { in: indexes } },
        select: {
            index: true,
            title: true,
            titleKana: true,
            artist: true,
            category: true,
            categoryShort: true,
            description: true,
            license: true,
            unlockType: true,
            charts: {
                select: { difficulty: true, level: true },
            },
        },
    });
    const storedByIndex = new Map(
        stored.map((item) => [item.index, storedMusicSnapshot(item)])
    );

    return music.flatMap((input) => {
        const payload = createMusicCatalogSnapshot(input);
        const beforeSnapshot = storedByIndex.get(payload.musicIndex) ?? null;
        if (!hasCatalogDifference(beforeSnapshot, payload)) return [];

        return [
            {
                input,
                payload,
                beforeSnapshot,
                fingerprint: catalogFingerprint(payload),
            },
        ];
    });
}

async function recordCatalogCandidate(
    update: DetectedCatalogUpdate,
    status: "pending" | "applied"
) {
    const where = {
        musicIndex_fingerprint: {
            musicIndex: update.payload.musicIndex,
            fingerprint: update.fingerprint,
        },
    };
    const existing = await db.musicCatalogCandidate.findUnique({
        where,
        select: { id: true, status: true },
    });
    const now = new Date();
    const payload = update.payload as Prisma.InputJsonValue;
    const beforeSnapshot = update.beforeSnapshot
        ? (update.beforeSnapshot as Prisma.InputJsonValue)
        : undefined;

    if (existing) {
        return db.musicCatalogCandidate.update({
            where: { id: existing.id },
            data: {
                payload,
                seenCount: { increment: 1 },
                lastSeenAt: now,
                ...(status === "applied"
                    ? {
                          status,
                          reviewedAt: now,
                          appliedAt: now,
                      }
                    : {}),
            },
            select: { id: true },
        });
    }

    return db.musicCatalogCandidate.create({
        data: {
            musicIndex: update.payload.musicIndex,
            fingerprint: update.fingerprint,
            payload,
            ...(beforeSnapshot ? { beforeSnapshot } : {}),
            status,
            ...(status === "applied"
                ? { reviewedAt: now, appliedAt: now }
                : {}),
        },
        select: { id: true },
    });
}

/**
 * 일반 사용자 동기화가 본 카탈로그 차이를 한 번 읽고 묶어서 씁니다(예전에는 곡마다 읽기와 쓰기를 동시에 했습니다).
 * 같은 지문이면 payload도 같아(지문은 payload 해시입니다) 다시 쓰지 않습니다. 상태 규칙은 recordCatalogCandidate와 같습니다.
 * 새 후보만 상한을 세고 넘친 수를 돌려줍니다.
 */
async function recordPendingCatalogCandidates(
    updates: DetectedCatalogUpdate[],
    submittedById: number
) {
    const key = (musicIndex: string, fingerprint: string) =>
        `${musicIndex}:${fingerprint}`;
    const existing = await db.musicCatalogCandidate.findMany({
        where: {
            OR: updates.map((update) => ({
                musicIndex: update.payload.musicIndex,
                fingerprint: update.fingerprint,
            })),
        },
        select: {
            id: true,
            musicIndex: true,
            fingerprint: true,
            status: true,
            createdAt: true,
            submittedById: true,
        },
    });
    // 관측 횟수는 한 사람이 후보 하나에 한 번만 올립니다. 내가 만든 후보와, 후보가 생긴 뒤에 내가 이미 전체 동기화를 보낸 후보는 다시 세지 않습니다.
    // 지금 처리 중인 동기화는 빼고 봅니다. 실패한 동기화도 후보를 이미 본 것으로 칩니다.
    const lastFullSync = existing.length
        ? await db.dataSync.findFirst({
              where: {
                  userId: submittedById,
                  syncScope: "full",
                  status: { not: "processing" },
              },
              orderBy: { startedAt: "desc" },
              select: { startedAt: true },
          })
        : null;
    const firstSeen = (item: (typeof existing)[number]) =>
        item.submittedById !== submittedById &&
        (!lastFullSync || item.createdAt > lastFullSync.startedAt);
    const found = new Set(
        existing.map((item) => key(item.musicIndex, item.fingerprint))
    );
    const unseen = updates.filter(
        (update) =>
            !found.has(key(update.payload.musicIndex, update.fingerprint))
    );
    const pending = existing
        .filter((item) => item.status === "pending" && firstSeen(item))
        .map((item) => item.id);
    // 반려하거나 반영한 후보는 다시 봐도 검토 대기로 되돌리지 않습니다.
    const settled = existing
        .filter((item) => item.status !== "pending" && firstSeen(item))
        .map((item) => item.id);
    const seenAgain = existing
        .filter((item) => !firstSeen(item))
        .map((item) => item.id);
    const now = new Date();
    // 세기와 넣기를 한 잠금 안에서 해서 여러 사람이 동시에 동기화해도 전체 상한을 넘지 않게 합니다.
    const createdCount = await db.$transaction(async (tx) => {
        if (unseen.length) await lockInTransaction(tx, "catalog-candidates");
        const [submittedToday, pendingTotal, pendingMine] = unseen.length
            ? await Promise.all([
                  tx.musicCatalogCandidate.count({
                      where: {
                          submittedById,
                          createdAt: {
                              gte: new Date(
                                  now.getTime() - CANDIDATE_WINDOW_MS
                              ),
                          },
                      },
                  }),
                  tx.musicCatalogCandidate.count({
                      where: { status: "pending" },
                  }),
                  tx.musicCatalogCandidate.count({
                      where: { status: "pending", submittedById },
                  }),
              ])
            : [0, 0, 0];
        if (unseen.length && pendingTotal >= MAX_PENDING_CANDIDATES)
            logServerError(new Error("Pending catalog candidates are full"), {
                event: "catalog.candidates.full",
                routePath: "/api/receivePlayerData",
                routeType: "route",
            });
        const created = unseen.slice(
            0,
            Math.max(
                0,
                Math.min(
                    NEW_CANDIDATES_PER_SYNC,
                    NEW_CANDIDATES_PER_DAY - submittedToday,
                    MAX_PENDING_CANDIDATES - pendingTotal,
                    MAX_PENDING_CANDIDATES_PER_SUBMITTER - pendingMine
                )
            )
        );
        if (created.length)
            await tx.musicCatalogCandidate.createMany({
                data: created.map((update) => ({
                    musicIndex: update.payload.musicIndex,
                    fingerprint: update.fingerprint,
                    payload: update.payload as Prisma.InputJsonValue,
                    ...(update.beforeSnapshot
                        ? {
                              beforeSnapshot:
                                  update.beforeSnapshot as Prisma.InputJsonValue,
                          }
                        : {}),
                    status: "pending" as const,
                    submittedById,
                })),
                skipDuplicates: true,
            });
        if (pending.length)
            await tx.musicCatalogCandidate.updateMany({
                // 읽은 뒤 운영자가 반려하거나 반영했으면 대기로 되돌리지 않습니다.
                where: { id: { in: pending }, status: "pending" },
                data: {
                    seenCount: { increment: 1 },
                    lastSeenAt: now,
                },
            });
        if (settled.length)
            await tx.musicCatalogCandidate.updateMany({
                where: { id: { in: settled } },
                data: { seenCount: { increment: 1 }, lastSeenAt: now },
            });
        if (seenAgain.length)
            await tx.musicCatalogCandidate.updateMany({
                where: { id: { in: seenAgain } },
                data: { lastSeenAt: now },
            });
        return created.length;
    });

    if (createdCount > 0) notifyAdminTodo("catalogUpdate");
    return unseen.length - createdCount;
}

export async function processBemaniCatalogUpdates(
    music: SyncMusicInput[],
    trustedAdminSync: boolean,
    submittedById: number
) {
    const updates = await detectCatalogUpdates(music);
    if (updates.length === 0) {
        return { detected: 0, pending: 0, applied: 0, overLimit: 0 };
    }

    if (!trustedAdminSync) {
        const overLimit = await recordPendingCatalogCandidates(
            updates,
            submittedById
        );
        return {
            detected: updates.length,
            pending: updates.length - overLimit,
            applied: 0,
            overLimit,
        };
    }

    await updateMusic(updates.map((update) => update.input));
    await Promise.all(
        updates.map((update) => recordCatalogCandidate(update, "applied"))
    );
    return {
        detected: updates.length,
        pending: 0,
        applied: updates.length,
        overLimit: 0,
    };
}

export function parseMusicCatalogSnapshot(value: unknown) {
    return musicCatalogSnapshotSchema.parse(value);
}

export function describeMusicCatalogChanges(
    before: MusicCatalogSnapshot | null,
    payload: MusicCatalogSnapshot
) {
    if (!before) return ["신규 악곡과 채보 추가"];

    const changes: string[] = [];
    const beforeCharts = new Map(
        before.charts.map((chart) => [chart.difficulty, chart.level])
    );
    for (const chart of payload.charts) {
        const previousLevel = beforeCharts.get(chart.difficulty);
        if (previousLevel === undefined) {
            changes.push(`${chart.difficulty} ${chart.level} 추가`);
        } else if (previousLevel !== chart.level) {
            changes.push(
                `${chart.difficulty} 레벨 ${previousLevel} → ${chart.level}`
            );
        }
    }

    if (
        before.title !== payload.title ||
        before.titleKana !== payload.titleKana ||
        before.artist !== payload.artist ||
        before.category !== payload.category ||
        before.categoryShort !== payload.categoryShort ||
        before.description !== payload.description ||
        before.license !== payload.license ||
        before.unlockType !== payload.unlockType
    ) {
        changes.push("악곡 정보 변경");
    }

    return changes.length > 0 ? changes : ["카탈로그 정보 변경"];
}

export async function applyMusicCatalogSnapshot(
    snapshot: MusicCatalogSnapshot
) {
    await updateMusic([
        {
            "@index": snapshot.musicIndex,
            title: snapshot.title,
            title_kana: snapshot.titleKana,
            artist: snapshot.artist,
            category: snapshot.category,
            category_short: snapshot.categoryShort,
            description: snapshot.description,
            license: snapshot.license,
            unlock_type: snapshot.unlockType,
            sheet: snapshot.charts,
        },
    ]);
}
