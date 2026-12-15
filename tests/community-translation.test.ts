import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    env: { GEMINI_API_KEY: "key" as string | undefined },
    generate: vi.fn(),
    opinionFind: vi.fn(),
    opinionUpdate: vi.fn(),
    replyFind: vi.fn(),
    replyUpdate: vi.fn(),
    claim: vi.fn(),
}));

vi.mock("@/lib/env/server", () => ({ serverEnv: mocks.env }));
vi.mock("@google/genai", () => ({
    ApiError: class extends Error {
        status = 500;
    },
    GoogleGenAI: class {
        models = { generateContent: mocks.generate };
    },
}));
vi.mock("@/lib/upload-rate-limit", () => ({
    claimUploadTokenQuota: mocks.claim,
}));
vi.mock("@/lib/db", () => ({
    default: {
        communityChartEvaluation: {
            findFirst: mocks.opinionFind,
            updateMany: mocks.opinionUpdate,
        },
        communityOpinionReply: {
            findFirst: mocks.replyFind,
            updateMany: mocks.replyUpdate,
        },
    },
}));

import { ApiError as GeminiApiError } from "@google/genai";

import { detectTextLanguage } from "@/lib/i18n/text-language";
import { OFFICIAL_X_TRANSLATION_MODELS } from "@/features/home/server/official-x-post-translation";
import {
    fillCommunityTranslations,
    getCommunityTranslation,
} from "@/features/music/server/community-translation";

describe("의견 글 언어 판별", () => {
    it("글자 종류로 가린다", () => {
        expect(detectTextLanguage("후반 트릴이 어려워요")).toBe("ko");
        expect(detectTextLanguage("後半のトリルが重い")).toBe("ja");
        expect(detectTextLanguage("縦連注意")).toBe("ja");
        expect(detectTextLanguage("Nice chart!")).toBe("en");
        // 한국어 글에 곡 제목(가나)이 섞여도 한국어로 판정합니다.
        expect(detectTextLanguage("アクアリウム 후반이 제일 어렵네요")).toBe(
            "ko"
        );
        expect(detectTextLanguage("990k 🎹")).toBeNull();
        expect(detectTextLanguage("12345 !!")).toBeNull();
    });
});

describe("의견 번역 — 「번역 보기」 를 누를 때 한 번 번역해 저장", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.env.GEMINI_API_KEY = "key";
        mocks.claim.mockResolvedValue({ allowed: true, grantId: 1 });
        mocks.opinionFind.mockResolvedValue({
            opinion: "後半のトリルが重い",
            opinionTranslations: null,
        });
        mocks.generate.mockResolvedValue({
            text: JSON.stringify({
                ko: "후반 트릴이 무겁다",
                en: "The late trills are heavy",
            }),
        });
    });

    it("글 언어를 뺀 두 언어를 한 번에 만들고, 본문이 그대로일 때만 저장한다", async () => {
        await expect(
            fillCommunityTranslations("opinion", 1, 7)
        ).resolves.toEqual({
            ko: "후반 트릴이 무겁다",
            en: "The late trills are heavy",
        });
        expect(mocks.generate).toHaveBeenCalledTimes(1);
        expect(mocks.opinionUpdate).toHaveBeenCalledWith({
            where: {
                id: 1,
                opinion: "後半のトリルが重い",
                user: { translationConsentAt: { not: null } },
            },
            data: {
                opinionTranslations: {
                    ko: "후반 트릴이 무겁다",
                    en: "The late trills are heavy",
                },
            },
        });
    });

    it("저장된 번역이 있으면 외부를 부르지 않는다", async () => {
        mocks.opinionFind.mockResolvedValue({
            opinion: "後半のトリルが重い",
            opinionTranslations: { ko: "저장된 번역", en: "Stored" },
        });
        await expect(
            getCommunityTranslation({
                kind: "opinion",
                id: 1,
                locale: "ko",
                userId: 7,
            })
        ).resolves.toBe("저장된 번역");
        await fillCommunityTranslations("opinion", 1, 7);
        expect(mocks.generate).not.toHaveBeenCalled();
        expect(mocks.claim).not.toHaveBeenCalled();
    });

    it("번역이 없던 글은 「번역 보기」 때 한 번 만들어 쓴다", async () => {
        await expect(
            getCommunityTranslation({
                kind: "opinion",
                id: 1,
                locale: "en",
                userId: 7,
            })
        ).resolves.toBe("The late trills are heavy");
        expect(mocks.generate).toHaveBeenCalledTimes(1);
    });

    it("원문보다 크게 길거나 원문에 없는 주소가 든 번역은 저장하지 않는다", async () => {
        for (const ko of [
            "가".repeat(9 * 4 + 41),
            "후반 트릴이 무겁다 https://example.com/prize",
        ]) {
            mocks.generate.mockResolvedValue({
                text: JSON.stringify({ ko, en: "The late trills are heavy" }),
            });
            await expect(
                fillCommunityTranslations("opinion", 1, 7)
            ).resolves.toEqual({});
        }
        expect(mocks.opinionUpdate).not.toHaveBeenCalled();

        // 원문에 있던 주소는 그대로 옮긴 것이라 받습니다.
        mocks.opinionFind.mockResolvedValue({
            opinion: "後半のトリル https://example.com/a",
            opinionTranslations: null,
        });
        mocks.generate.mockResolvedValue({
            text: JSON.stringify({
                ko: "후반 트릴 https://example.com/a",
                en: "Late trills https://example.com/a",
            }),
        });
        await fillCommunityTranslations("opinion", 1, 7);
        expect(mocks.opinionUpdate).toHaveBeenCalledOnce();
    });

    it("키가 없으면 번역하지 않는다", async () => {
        mocks.env.GEMINI_API_KEY = undefined;
        await expect(
            fillCommunityTranslations("reply", 2, 7)
        ).resolves.toBeNull();
        await expect(
            getCommunityTranslation({
                kind: "reply",
                id: 2,
                locale: "en",
                userId: 7,
            })
        ).rejects.toMatchObject({ code: "unavailable" });
        expect(mocks.generate).not.toHaveBeenCalled();
    });
});

describe("번역 생성 — 손님은 저장된 번역만, 로그인 사용자는 시간당 한도", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.env.GEMINI_API_KEY = "key";
        mocks.claim.mockResolvedValue({ allowed: true, grantId: 1 });
        mocks.opinionFind.mockResolvedValue({
            opinion: "後半のトリルが重い",
            opinionTranslations: { ko: "저장된 번역" },
        });
        mocks.generate.mockResolvedValue({
            text: JSON.stringify({
                ko: "후반 트릴이 무겁다",
                en: "The late trills are heavy",
            }),
        });
    });

    it("gives a guest the stored translation without calling the model", async () => {
        await expect(
            getCommunityTranslation({
                kind: "opinion",
                id: 1,
                locale: "ko",
                userId: null,
            })
        ).resolves.toBe("저장된 번역");
        expect(mocks.claim).not.toHaveBeenCalled();
        expect(mocks.generate).not.toHaveBeenCalled();
    });

    it("refuses to create a missing translation for a guest", async () => {
        await expect(
            getCommunityTranslation({
                kind: "opinion",
                id: 1,
                locale: "en",
                userId: null,
            })
        ).rejects.toMatchObject({ code: "login" });
        expect(mocks.claim).not.toHaveBeenCalled();
        expect(mocks.generate).not.toHaveBeenCalled();
        expect(mocks.opinionUpdate).not.toHaveBeenCalled();
    });

    it("spends one of the signed-in person's hourly translations per model call", async () => {
        await expect(
            getCommunityTranslation({
                kind: "opinion",
                id: 1,
                locale: "en",
                userId: 7,
            })
        ).resolves.toBe("The late trills are heavy");
        expect(mocks.claim).toHaveBeenCalledTimes(1);
        expect(mocks.claim).toHaveBeenCalledWith(7, "community-translation");
    });

    it("stops before the model when the hourly limit is used up", async () => {
        mocks.claim.mockResolvedValue({ allowed: false, grantId: null });
        await expect(
            getCommunityTranslation({
                kind: "opinion",
                id: 1,
                locale: "en",
                userId: 7,
            })
        ).rejects.toMatchObject({ code: "dailyLimit" });
        await expect(
            fillCommunityTranslations("opinion", 1, 7)
        ).rejects.toMatchObject({ code: "dailyLimit" });
        expect(mocks.generate).not.toHaveBeenCalled();
        expect(mocks.opinionUpdate).not.toHaveBeenCalled();
    });
});

describe("번역 생성 — 막힌 모델은 홈과 같은 판정으로 다음 모델에 넘긴다", () => {
    const translated = {
        ko: "후반 트릴이 무겁다",
        en: "The late trills are heavy",
    };
    const geminiError = (status: number) =>
        Object.assign(new GeminiApiError({ status, message: "blocked" }), {
            status,
        });
    const calledModels = () =>
        mocks.generate.mock.calls.map((call) => call[0].model);

    beforeEach(() => {
        vi.clearAllMocks();
        vi.spyOn(console, "error").mockImplementation(() => {});
        mocks.env.GEMINI_API_KEY = "key";
        mocks.claim.mockResolvedValue({ allowed: true, grantId: 1 });
        mocks.opinionFind.mockResolvedValue({
            opinion: "後半のトリルが重い",
            opinionTranslations: null,
        });
        mocks.generate.mockReset();
    });

    it.each([403, 404, 429, 500, 503])(
        "moves to the next model on HTTP %i and saves its translation",
        async (status) => {
            mocks.generate
                .mockRejectedValueOnce(geminiError(status))
                .mockResolvedValueOnce({ text: JSON.stringify(translated) });
            await expect(
                fillCommunityTranslations("opinion", 1, 7)
            ).resolves.toEqual(translated);
            expect(calledModels()).toEqual(
                OFFICIAL_X_TRANSLATION_MODELS.slice(0, 2)
            );
            expect(mocks.opinionUpdate).toHaveBeenCalledTimes(1);
            expect(mocks.claim).toHaveBeenCalledTimes(1);
        }
    );

    it("moves to the next model on a timeout", async () => {
        mocks.generate
            .mockRejectedValueOnce(
                Object.assign(
                    new Error("The operation was aborted due to timeout"),
                    { name: "TimeoutError" }
                )
            )
            .mockResolvedValueOnce({ text: JSON.stringify(translated) });
        await expect(
            getCommunityTranslation({
                kind: "opinion",
                id: 1,
                locale: "en",
                userId: 7,
            })
        ).resolves.toBe("The late trills are heavy");
        expect(calledModels()).toEqual(
            OFFICIAL_X_TRANSLATION_MODELS.slice(0, 2)
        );
    });

    it.each([400, 401])(
        "stops at the first model on HTTP %i",
        async (status) => {
            mocks.generate
                .mockRejectedValueOnce(geminiError(status))
                .mockResolvedValueOnce({ text: JSON.stringify(translated) });
            await expect(
                getCommunityTranslation({
                    kind: "opinion",
                    id: 1,
                    locale: "en",
                    userId: 7,
                })
            ).rejects.toMatchObject({ code: "failed" });
            expect(mocks.generate).toHaveBeenCalledTimes(1);
            expect(mocks.opinionUpdate).not.toHaveBeenCalled();
        }
    );

    it.each([
        ["malformed JSON", "not json"],
        ["missing field", JSON.stringify({ ko: "만" })],
        ["no text", undefined],
    ])("stops at the first model on %s", async (_, raw) => {
        mocks.generate
            .mockResolvedValueOnce({ text: raw })
            .mockResolvedValueOnce({ text: JSON.stringify(translated) });
        await expect(
            fillCommunityTranslations("opinion", 1, 7)
        ).resolves.toEqual({});
        expect(mocks.generate).toHaveBeenCalledTimes(1);
        expect(mocks.opinionUpdate).not.toHaveBeenCalled();
    });

    it("fails the same way once every model is blocked", async () => {
        mocks.generate.mockRejectedValue(geminiError(404));
        await expect(
            getCommunityTranslation({
                kind: "opinion",
                id: 1,
                locale: "en",
                userId: 7,
            })
        ).rejects.toMatchObject({ code: "failed" });
        expect(calledModels()).toEqual([...OFFICIAL_X_TRANSLATION_MODELS]);
        expect(mocks.opinionUpdate).not.toHaveBeenCalled();
    });
});
