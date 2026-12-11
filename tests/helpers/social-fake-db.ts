import { vi } from "vitest";

type Row = Record<string, unknown>;

/** 자동 게시 표 둘을 메모리에서 흉내 낸 db입니다. claim SQL의 규칙(기한, 잠금, 앞선 대기 줄)도 같은 뜻으로 따릅니다. */
export function createSocialFakeDb() {
    const posts: Row[] = [];
    const messages: Row[] = [];
    let clock = Date.now() - 60_000;
    const tick = () => new Date((clock += 1));
    const ids = (() => {
        let n = 0;
        return () => `id-${(n += 1)}`;
    })();
    const find = (where: Row) =>
        posts.find((post) => {
            const key = where.source_sourceId_channel as Row;
            return (
                post.source === key.source &&
                post.sourceId === key.sourceId &&
                post.channel === key.channel
            );
        });

    const db = {
        socialPost: {
            findUnique: vi.fn(async ({ where }: { where: Row }) => {
                const post = find(where);
                return post ? { ...post } : null;
            }),
            upsert: vi.fn(
                async ({
                    where,
                    create,
                    update,
                }: {
                    where: Row;
                    create: Row;
                    update: Row;
                }) => {
                    const existing = find(where);
                    if (existing) {
                        Object.assign(existing, update);
                        return { id: existing.id };
                    }
                    const post = {
                        id: ids(),
                        externalId: null,
                        deletedAt: null,
                        ...create,
                    };
                    posts.push(post);
                    return { id: post.id };
                }
            ),
            update: vi.fn(
                async ({ where, data }: { where: Row; data: Row }) => {
                    Object.assign(
                        posts.find((post) => post.id === where.id)!,
                        data
                    );
                }
            ),
        },
        socialOutboxMessage: {
            create: vi.fn(async ({ data }: { data: Row }) => {
                messages.push({
                    id: ids(),
                    status: "pending",
                    attempts: 0,
                    nextAttemptAt: new Date(0),
                    lockedUntil: null,
                    lastError: null,
                    lastHttpStatus: null,
                    createdAt: tick(),
                    ...data,
                });
            }),
            update: vi.fn(
                async ({ where, data }: { where: Row; data: Row }) => {
                    Object.assign(
                        messages.find((message) => message.id === where.id)!,
                        data
                    );
                }
            ),
            findMany: vi.fn(
                async ({ where }: { where: { id: { in: string[] } } }) =>
                    messages
                        .filter((message) =>
                            where.id.in.includes(message.id as string)
                        )
                        .map((message) => ({
                            ...message,
                            post: {
                                ...posts.find(
                                    (post) => post.id === message.postId
                                ),
                            },
                        }))
            ),
        },
        $queryRaw: vi.fn(async (_strings: unknown, ...values: unknown[]) => {
            const limit = values[1] as number;
            const now = Date.now();
            const due = messages
                .filter(
                    (message) =>
                        message.status === "pending" &&
                        (message.nextAttemptAt as Date).getTime() <= now &&
                        (!message.lockedUntil ||
                            (message.lockedUntil as Date).getTime() < now) &&
                        !messages.some(
                            (earlier) =>
                                earlier.postId === message.postId &&
                                earlier.status === "pending" &&
                                (earlier.createdAt as Date) <
                                    (message.createdAt as Date)
                        )
                )
                .slice(0, limit);
            for (const message of due) {
                message.lockedUntil = new Date(now + 300_000);
            }
            return due.map((message) => ({ id: message.id }));
        }),
        $transaction: vi.fn(async (run: unknown) =>
            typeof run === "function"
                ? (run as (tx: unknown) => unknown)(db)
                : Promise.all(run as Promise<unknown>[])
        ),
    };
    return { db, posts, messages };
}
