import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    feedbackFindMany: vi.fn(),
    feedbackDeleteMany: vi.fn(),
    submissionFindMany: vi.fn(),
    submissionUpdateMany: vi.fn(),
    submissionDeleteMany: vi.fn(),
    executeRaw: vi.fn(),
    deleteBlobStrict: vi.fn(),
    userFindMany: vi.fn(),
    eventFindMany: vi.fn(),
    translationFindMany: vi.fn(),
    blobList: vi.fn(),
    blobDel: vi.fn(),
    reportDeleteMany: vi.fn(),
    musecatActionDeleteMany: vi.fn(),
    outboxDeleteMany: vi.fn(),
    codeDeleteMany: vi.fn(),
    accessDeleteMany: vi.fn(),
    refreshDeleteMany: vi.fn(),
    musecatConnectionUpdateMany: vi.fn(),
    incompleteUserFindMany: vi.fn(),
    deleteAccountData: vi.fn(),
    env: { PRIVATE_BLOB_READ_WRITE_TOKEN: undefined as string | undefined },
}));

vi.mock("@/lib/db", () => ({
    default: {
        feedbackReport: {
            findMany: mocks.feedbackFindMany,
            deleteMany: mocks.feedbackDeleteMany,
        },
        examSubmission: {
            findMany: mocks.submissionFindMany,
            updateMany: mocks.submissionUpdateMany,
            deleteMany: mocks.submissionDeleteMany,
        },
        user: {
            // 업로드 참조 조회와 가입을 끝내지 않은 계정 조회가 같은 표를 읽습니다.
            findMany: (args: { where: Record<string, unknown> }) =>
                "profileCompletedAt" in args.where
                    ? mocks.incompleteUserFindMany(args)
                    : mocks.userFindMany(args),
        },
        communityEvent: { findMany: mocks.eventFindMany },
        announcementTranslation: { findMany: mocks.translationFindMany },
        communityOpinionReport: { deleteMany: mocks.reportDeleteMany },
        musecatAction: { deleteMany: mocks.musecatActionDeleteMany },
        partnerOutboxMessage: { deleteMany: mocks.outboxDeleteMany },
        oAuthAuthorizationCode: { deleteMany: mocks.codeDeleteMany },
        oAuthAccessToken: { deleteMany: mocks.accessDeleteMany },
        oAuthRefreshToken: { deleteMany: mocks.refreshDeleteMany },
        musecatConnection: { updateMany: mocks.musecatConnectionUpdateMany },
        $executeRaw: mocks.executeRaw,
    },
}));

vi.mock("@/lib/env/server", () => ({ serverEnv: mocks.env }));

vi.mock("@/lib/blob", () => ({
    deleteBlobStrict: mocks.deleteBlobStrict,
}));

vi.mock("@/features/settings/server/account-deletion-service", () => ({
    ACCOUNT_UPLOADS_SELECT: {
        avatar: true,
        feedbackReports: { select: { imageUrl: true } },
        examSubmissions: { select: { proofImageUrl: true } },
    },
    deleteAccountData: mocks.deleteAccountData,
}));

vi.mock("@vercel/blob", () => ({
    list: mocks.blobList,
    del: mocks.blobDel,
}));

import { runPrivacyRetention } from "@/features/privacy/server/privacy-retention";

describe("개인정보 6개월 보관 정리", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.feedbackFindMany.mockResolvedValue([
            { id: 1, imageUrl: "feedback-image" },
        ]);
        mocks.submissionFindMany
            .mockResolvedValueOnce([{ id: 2, proofImageUrl: "approved-proof" }])
            .mockResolvedValueOnce([
                { id: 3, proofImageUrl: "rejected-proof" },
            ]);
        mocks.deleteBlobStrict.mockResolvedValue(undefined);
        mocks.feedbackDeleteMany.mockResolvedValue({ count: 1 });
        mocks.submissionUpdateMany.mockResolvedValue({ count: 1 });
        mocks.submissionDeleteMany.mockResolvedValue({ count: 1 });
        mocks.executeRaw
            .mockResolvedValueOnce(12)
            .mockResolvedValueOnce(1)
            .mockResolvedValueOnce(40);
        mocks.blobList.mockResolvedValue({ blobs: [], hasMore: false });
        mocks.blobDel.mockResolvedValue(undefined);
        mocks.userFindMany.mockResolvedValue([]);
        mocks.eventFindMany.mockResolvedValue([]);
        mocks.translationFindMany.mockResolvedValue([]);
        mocks.reportDeleteMany.mockResolvedValue({ count: 2 });
        mocks.musecatActionDeleteMany.mockResolvedValue({ count: 3 });
        mocks.outboxDeleteMany.mockResolvedValue({ count: 4 });
        mocks.codeDeleteMany.mockResolvedValue({ count: 1 });
        mocks.accessDeleteMany.mockResolvedValue({ count: 5 });
        mocks.refreshDeleteMany.mockResolvedValue({ count: 6 });
        mocks.musecatConnectionUpdateMany.mockResolvedValue({ count: 7 });
        mocks.incompleteUserFindMany.mockResolvedValue([]);
        mocks.deleteAccountData.mockResolvedValue(undefined);
    });

    it("처리한 신고 · 뮤즈캣 요청 · 파트너 알림은 6개월, 만료된 OAuth 코드 · 토큰은 만료 하루 뒤 지운다", async () => {
        const result = await runPrivacyRetention(
            new Date("2026-07-27T03:00:00+09:00")
        );

        expect(result).toMatchObject({
            opinionReportsDeleted: 2,
            musecatActionsDeleted: 3,
            partnerOutboxDeleted: 4,
            oauthCredentialsDeleted: 12,
            failed: 0,
        });
        const cutoff = new Date("2026-01-26T18:00:00.000Z");
        // 신고는 처리한 시각부터 셉니다. 글쓴이가 글을 지워 updated_at이 바뀌어도 늦어지지 않습니다.
        expect(mocks.reportDeleteMany).toHaveBeenCalledWith({
            where: { status: "resolved", resolvedAt: { lte: cutoff } },
        });
        expect(mocks.musecatActionDeleteMany).toHaveBeenCalledWith({
            where: { createdAt: { lte: cutoff } },
        });
        // 보내지 못해 pending으로 남은 알림도 함께 지웁니다.
        expect(mocks.outboxDeleteMany).toHaveBeenCalledWith({
            where: { createdAt: { lte: cutoff } },
        });
        const expired = {
            where: { expiresAt: { lt: new Date("2026-07-25T18:00:00.000Z") } },
        };
        expect(mocks.codeDeleteMany).toHaveBeenCalledWith(expired);
        expect(mocks.accessDeleteMany).toHaveBeenCalledWith(expired);
        expect(mocks.refreshDeleteMany).toHaveBeenCalledWith(expired);
    });

    it("refresh 묶음이 만료된 지 하루 넘은 뮤즈캣 연결은 줄을 두고 토큰만 비운다", async () => {
        const result = await runPrivacyRetention(
            new Date("2026-07-27T03:00:00+09:00")
        );

        expect(result).toMatchObject({ musecatTokensCleared: 7, failed: 0 });
        expect(mocks.musecatConnectionUpdateMany).toHaveBeenCalledWith({
            where: {
                familyExpiresAt: { lt: new Date("2026-07-25T18:00:00.000Z") },
                OR: [
                    { accessTokenEnc: { not: null } },
                    { refreshTokenEnc: { not: null } },
                ],
            },
            data: { accessTokenEnc: null, refreshTokenEnc: null },
        });
    });

    it("가입을 끝내지 않고 7일이 지난 계정은 탈퇴와 같은 삭제를 거친다", async () => {
        const avatar =
            "https://abc.public.blob.vercel-storage.com/avatars/8/discord.webp";
        const accounts = [
            { id: 8, avatar, feedbackReports: [], examSubmissions: [] },
            { id: 9, avatar: null, feedbackReports: [], examSubmissions: [] },
        ];
        mocks.incompleteUserFindMany.mockResolvedValue(accounts);

        const result = await runPrivacyRetention(
            new Date("2026-07-27T03:00:00+09:00")
        );

        expect(result).toMatchObject({
            incompleteAccountsDeleted: 2,
            failed: 0,
        });
        expect(mocks.incompleteUserFindMany).toHaveBeenCalledWith({
            where: {
                profileCompletedAt: null,
                createdAt: { lt: new Date("2026-07-19T18:00:00.000Z") },
            },
            select: {
                id: true,
                avatar: true,
                feedbackReports: { select: { imageUrl: true } },
                examSubmissions: { select: { proofImageUrl: true } },
            },
            orderBy: { id: "asc" },
            take: 100,
        });
        expect(mocks.deleteAccountData).toHaveBeenCalledTimes(2);
        expect(mocks.deleteAccountData).toHaveBeenCalledWith(8, accounts[0]);
        expect(mocks.deleteAccountData).toHaveBeenCalledWith(9, accounts[1]);
    });

    it("삭제에 실패한 미완료 계정은 실패로 세고 다음 계정으로 넘어간다", async () => {
        mocks.incompleteUserFindMany.mockResolvedValue([
            { id: 8, avatar: null, feedbackReports: [], examSubmissions: [] },
            { id: 9, avatar: null, feedbackReports: [], examSubmissions: [] },
        ]);
        mocks.deleteAccountData.mockRejectedValueOnce(new Error("blob error"));

        const result = await runPrivacyRetention(
            new Date("2026-07-27T03:00:00+09:00")
        );

        expect(mocks.deleteAccountData).toHaveBeenCalledTimes(2);
        expect(result).toMatchObject({
            incompleteAccountsDeleted: 1,
            failed: 1,
        });
    });

    it("처리 완료 자료를 유형별 보관 정책에 맞게 정리한다", async () => {
        const result = await runPrivacyRetention(
            new Date("2026-07-27T03:00:00+09:00")
        );

        expect(result).toMatchObject({
            cutoff: "2026-01-26T18:00:00.000Z",
            feedbackDeleted: 1,
            approvedExamRedacted: 1,
            rejectedExamDeleted: 1,
            failed: 0,
        });
        expect(mocks.submissionUpdateMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: expect.objectContaining({
                    id: 2,
                    status: "approved",
                }),
                data: { proofImageUrl: null, reviewNote: null },
            })
        );
        expect(mocks.submissionDeleteMany).toHaveBeenCalledWith(
            expect.objectContaining({
                where: expect.objectContaining({
                    id: 3,
                    status: "rejected",
                }),
            })
        );
    });

    it("방문자 해시·그날의 무작위 값은 오늘(서울) 이전 것을, 날짜별 합계는 90일 지난 것을 지운다", async () => {
        const result = await runPrivacyRetention(
            new Date("2026-07-27T03:00:00+09:00")
        );

        expect(result).toMatchObject({
            analyticsVisitorsDeleted: 12,
            analyticsSaltsDeleted: 1,
            analyticsCountsDeleted: 40,
        });
        // 태그 템플릿 호출의 값 부분은 [SQL 조각, 날짜] 입니다.
        const dates = mocks.executeRaw.mock.calls.map((call) => call.slice(1));
        expect(dates).toEqual([["2026-07-27"], ["2026-07-27"], ["2026-04-28"]]);
        const statements = mocks.executeRaw.mock.calls.map((call) =>
            (call[0] as string[]).join("?")
        );
        expect(statements[0]).toContain('"analytics_visitors"');
        expect(statements[1]).toContain('"analytics_salts"');
        expect(statements[2]).toContain('"analytics_daily_counts"');
    });

    it("Blob 삭제가 실패한 자료는 DB에서 삭제하지 않는다", async () => {
        mocks.deleteBlobStrict.mockRejectedValueOnce(new Error("blob error"));

        const result = await runPrivacyRetention(
            new Date("2026-07-27T03:00:00+09:00")
        );

        expect(result.failed).toBe(1);
        expect(mocks.feedbackDeleteMany).not.toHaveBeenCalled();
        expect(mocks.submissionUpdateMany).toHaveBeenCalledOnce();
        expect(mocks.submissionDeleteMany).toHaveBeenCalledOnce();
    });
});

describe("저장하지 않은 공개 업로드 정리", () => {
    const now = new Date("2026-07-27T03:00:00+09:00");
    const host = "https://abc.public.blob.vercel-storage.com";
    const blob = (pathname: string, uploadedAt: string) => ({
        url: `${host}/${pathname}`,
        pathname,
        uploadedAt: new Date(uploadedAt),
    });
    const old = "2026-07-26T02:59:59+09:00";
    const recent = "2026-07-26T03:00:01+09:00";

    beforeEach(() => {
        vi.clearAllMocks();
        vi.stubEnv("VERCEL_ENV", "production");
        mocks.feedbackFindMany.mockResolvedValue([]);
        mocks.submissionFindMany.mockResolvedValue([]);
        mocks.executeRaw.mockResolvedValue(0);
        mocks.blobDel.mockResolvedValue(undefined);
        mocks.userFindMany.mockResolvedValue([]);
        mocks.eventFindMany.mockResolvedValue([]);
        mocks.translationFindMany.mockResolvedValue([]);
    });
    afterEach(() => {
        vi.unstubAllEnvs();
        mocks.env.PRIVATE_BLOB_READ_WRITE_TOKEN = undefined;
    });

    it("제출하지 않은 비공개 업로드도 24시간 뒤 비공개 저장소 토큰으로 지운다", async () => {
        mocks.env.PRIVATE_BLOB_READ_WRITE_TOKEN = "private-token";
        const privateHost = "https://abc.private.blob.vercel-storage.com";
        const file = (pathname: string, uploadedAt: string) => ({
            url: `${privateHost}/${pathname}`,
            pathname,
            uploadedAt: new Date(uploadedAt),
        });
        mocks.blobList.mockImplementation(
            async ({ prefix }: { prefix: string }) => ({
                hasMore: false,
                blobs:
                    prefix === "feedback/"
                        ? [
                              file("feedback/1/report-used.webp", old),
                              file("feedback/1/report-orphan.webp", old),
                              file("feedback/1/report-new.webp", recent),
                          ]
                        : prefix === "exam-proofs/"
                          ? [
                                file("exam-proofs/1/2/proof-used.webp", old),
                                file("exam-proofs/1/2/proof-orphan.webp", old),
                            ]
                          : [],
            })
        );
        mocks.feedbackFindMany.mockResolvedValue([
            { id: 1, imageUrl: `${privateHost}/feedback/1/report-used.webp` },
        ]);
        mocks.submissionFindMany.mockReset();
        mocks.submissionFindMany.mockResolvedValue([
            {
                id: 2,
                proofImageUrl: `${privateHost}/exam-proofs/1/2/proof-used.webp`,
            },
        ]);
        mocks.feedbackDeleteMany.mockResolvedValue({ count: 0 });
        mocks.submissionUpdateMany.mockResolvedValue({ count: 0 });
        mocks.submissionDeleteMany.mockResolvedValue({ count: 0 });

        const result = await runPrivacyRetention(now);

        expect(mocks.blobList).toHaveBeenCalledWith({
            prefix: "feedback/",
            cursor: undefined,
            token: "private-token",
        });
        expect(mocks.blobDel).toHaveBeenCalledOnce();
        expect(mocks.blobDel).toHaveBeenCalledWith(
            [
                `${privateHost}/feedback/1/report-orphan.webp`,
                `${privateHost}/exam-proofs/1/2/proof-orphan.webp`,
            ],
            { token: "private-token" }
        );
        expect(result.orphanUploadsDeleted).toBe(2);
    });

    it("24시간이 지났고 어디에도 주소가 없는 파일만 지운다", async () => {
        mocks.blobList.mockImplementation(
            async ({ prefix }: { prefix: string }) => ({
                hasMore: false,
                blobs:
                    prefix === "avatars/"
                        ? [
                              blob("avatars/1/profile-used.webp", old),
                              blob("avatars/2/profile-orphan.webp", old),
                              blob("avatars/3/profile-new.webp", recent),
                          ]
                        : [
                              blob("events/4/banner-draft.webp", old),
                              blob("events/4/banner-public.webp", old),
                              blob("events/4/image-draft.webp", old),
                              blob("events/4/image-public.webp", old),
                              blob("events/5/image-notice.webp", old),
                              blob("events/6/image-orphan.webp", old),
                          ],
            })
        );
        mocks.userFindMany.mockResolvedValue([
            { avatar: `${host}/avatars/1/profile-used.webp` },
        ]);
        mocks.eventFindMany.mockResolvedValue([
            {
                bannerUrl: `${host}/events/4/banner-draft.webp`,
                publishedBannerUrl: `${host}/events/4/banner-public.webp`,
                content: `본문\n\n![](${host}/events/4/image-draft.webp)`,
                publishedContent: `![사진](${host}/events/4/image-public.webp)`,
            },
        ]);
        mocks.translationFindMany.mockResolvedValue([
            { content: `![](${host}/events/5/image-notice.webp)` },
        ]);

        const result = await runPrivacyRetention(now);

        expect(mocks.blobList).toHaveBeenCalledWith({
            prefix: "avatars/",
            cursor: undefined,
        });
        expect(mocks.blobList).toHaveBeenCalledWith({
            prefix: "events/",
            cursor: undefined,
        });
        expect(mocks.blobDel).toHaveBeenCalledOnce();
        expect(mocks.blobDel).toHaveBeenCalledWith([
            `${host}/avatars/2/profile-orphan.webp`,
            `${host}/events/6/image-orphan.webp`,
        ]);
        expect(result).toMatchObject({ orphanUploadsDeleted: 2, failed: 0 });
    });

    it("목록은 cursor 로 끝까지 받는다", async () => {
        mocks.blobList.mockImplementation(
            async ({ prefix, cursor }: { prefix: string; cursor?: string }) =>
                prefix === "avatars/" && !cursor
                    ? {
                          hasMore: true,
                          cursor: "next",
                          blobs: [blob("avatars/1/profile-a.webp", old)],
                      }
                    : {
                          hasMore: false,
                          blobs:
                              prefix === "avatars/"
                                  ? [blob("avatars/1/profile-b.webp", old)]
                                  : [],
                      }
        );

        const result = await runPrivacyRetention(now);

        expect(mocks.blobList).toHaveBeenCalledWith({
            prefix: "avatars/",
            cursor: "next",
        });
        expect(mocks.blobDel).toHaveBeenCalledWith([
            `${host}/avatars/1/profile-a.webp`,
            `${host}/avatars/1/profile-b.webp`,
        ]);
        expect(result.orphanUploadsDeleted).toBe(2);
    });

    it("한 번에 500개까지만 지운다", async () => {
        mocks.blobList.mockImplementation(
            async ({ prefix }: { prefix: string }) => ({
                hasMore: false,
                blobs:
                    prefix === "events/"
                        ? Array.from({ length: 650 }, (_, index) =>
                              blob(`events/1/image-${index}.webp`, old)
                          )
                        : [],
            })
        );

        const result = await runPrivacyRetention(now);

        const deleted = mocks.blobDel.mock.calls.flatMap(
            ([urls]) => urls as string[]
        );
        expect(deleted).toHaveLength(500);
        expect(new Set(deleted).size).toBe(500);
        expect(result.orphanUploadsDeleted).toBe(500);
    });

    it("삭제가 실패한 묶음은 지운 수에 넣지 않고 실패로 센다", async () => {
        mocks.blobList.mockImplementation(
            async ({ prefix }: { prefix: string }) => ({
                hasMore: false,
                blobs:
                    prefix === "events/"
                        ? Array.from({ length: 150 }, (_, index) =>
                              blob(`events/1/image-${index}.webp`, old)
                          )
                        : [],
            })
        );
        mocks.blobDel.mockRejectedValueOnce(new Error("blob error"));

        const result = await runPrivacyRetention(now);

        expect(mocks.blobDel).toHaveBeenCalledTimes(2);
        expect(result).toMatchObject({ orphanUploadsDeleted: 50, failed: 1 });
    });

    it("참조를 읽지 못하면 아무것도 지우지 않는다", async () => {
        mocks.blobList.mockResolvedValue({
            hasMore: false,
            blobs: [blob("avatars/1/profile-a.webp", old)],
        });
        mocks.userFindMany.mockRejectedValueOnce(new Error("db error"));

        const result = await runPrivacyRetention(now);

        expect(mocks.blobDel).not.toHaveBeenCalled();
        expect(result).toMatchObject({ orphanUploadsDeleted: 0, failed: 1 });
    });

    it("운영 배포가 아니면 저장소를 보지 않는다", async () => {
        vi.stubEnv("VERCEL_ENV", "preview");

        const result = await runPrivacyRetention(now);

        expect(mocks.blobList).not.toHaveBeenCalled();
        expect(mocks.blobDel).not.toHaveBeenCalled();
        expect(result.orphanUploadsDeleted).toBe(0);
    });
});
