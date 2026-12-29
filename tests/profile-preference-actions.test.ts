import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    session: vi.fn(),
    arcade: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
    revalidate: vi.fn(),
    tag: vi.fn(),
    log: vi.fn(),
    claim: vi.fn(),
}));
vi.mock("@/lib/upload-rate-limit", () => ({
    claimUploadTokenQuota: mocks.claim,
}));
vi.mock("@/lib/session", () => ({ default: mocks.session }));
vi.mock("@/lib/db", () => ({
    default: {
        arcade: { findFirst: mocks.arcade },
        user: { update: mocks.update, updateMany: mocks.updateMany },
    },
}));
vi.mock("next/cache", () => ({
    revalidatePath: mocks.revalidate,
    updateTag: mocks.tag,
}));
vi.mock("@/lib/observability/server", () => ({ logServerError: mocks.log }));

import {
    clearPreferredArcade,
    setPreferredArcade,
} from "@/app/(site)/gamecenter/actions";
import { regenerateSyncToken } from "@/app/(site)/bookmarklet/action";
import { createTranslator, getMessages } from "@/lib/i18n/messages";
import { CACHE_TAGS, getUserProfileTag } from "@/lib/cache-tags";
import type { Locale } from "@/lib/i18n/routing";

describe("profile preference action boundaries", () => {
    beforeEach(() => {
        vi.resetAllMocks();
        mocks.session.mockResolvedValue({ id: 7 });
        mocks.arcade.mockResolvedValue({ id: 4, name: "Arcade" });
        mocks.update.mockResolvedValue({});
        mocks.claim.mockResolvedValue({ allowed: true, grantId: 1 });
    });
    it("저장 한도를 넘으면 선호 오락실을 바꾸지 않고 캐시도 비우지 않는다", async () => {
        mocks.claim.mockResolvedValue({ allowed: false, grantId: null });
        const t = createTranslator(getMessages("ko"));
        const limited = {
            success: false,
            message: t("common.tooManyRequests"),
        };
        expect(await setPreferredArcade(4, "ko")).toEqual(limited);
        expect(await clearPreferredArcade(4, "ko")).toEqual(limited);
        expect(await regenerateSyncToken("ko")).toEqual(limited);
        expect(mocks.claim.mock.calls).toEqual([
            [7, "settings-save"],
            [7, "settings-save"],
            [7, "settings-save"],
        ]);
        expect(mocks.update).not.toHaveBeenCalled();
        expect(mocks.updateMany).not.toHaveBeenCalled();
        expect(mocks.tag).not.toHaveBeenCalled();
        expect(mocks.revalidate).not.toHaveBeenCalled();
    });
    it.each(["ko", "ja", "en"] as const)(
        "requires login with %s copy",
        async (locale) => {
            mocks.session.mockResolvedValue({});
            const t = createTranslator(getMessages(locale));
            expect(await setPreferredArcade(4, locale)).toEqual({
                success: false,
                message: t("onboarding.error.loginRequired"),
            });
            expect(await regenerateSyncToken(locale)).toEqual({
                success: false,
                message: t("sync.loginRequired"),
            });
            expect(mocks.arcade).not.toHaveBeenCalled();
            expect(mocks.update).not.toHaveBeenCalled();
        }
    );
    it.each([NaN, Infinity, 1.5, "4", null])(
        "rejects malformed arcade %s before persistence",
        async (input) => {
            expect((await setPreferredArcade(input as number)).success).toBe(
                false
            );
            expect(mocks.arcade).not.toHaveBeenCalled();
            expect(mocks.update).not.toHaveBeenCalled();
        }
    );
    it("requires an existing active arcade", async () => {
        mocks.arcade.mockResolvedValue(null);
        expect((await setPreferredArcade(4)).success).toBe(false);
        expect(mocks.arcade).toHaveBeenCalledWith({
            where: { id: 4, isActive: true },
            select: { id: true, name: true },
        });
        expect(mocks.update).not.toHaveBeenCalled();
        expect(mocks.tag).not.toHaveBeenCalled();
    });
    it("saves only the session user's preference and retains cache targets", async () => {
        expect((await setPreferredArcade(4, "ja")).success).toBe(true);
        expect(mocks.update).toHaveBeenCalledWith({
            where: { id: 7 },
            data: { preferredArcadeId: 4 },
        });
        expect(mocks.tag.mock.calls).toEqual([
            [CACHE_TAGS.arcades],
            [getUserProfileTag(7)],
        ]);
        expect(mocks.revalidate.mock.calls).toEqual([
            ["/gamecenter"],
            ["/profile/7"],
            ["/profile/settings"],
        ]);
    });
    it.each(["ko", "ja", "en"] as const)(
        "normalizes persistence errors in %s without invalidation",
        async (locale) => {
            mocks.update.mockRejectedValue(new Error("database unavailable"));
            const t = createTranslator(getMessages(locale));
            expect(await setPreferredArcade(4, locale)).toEqual({
                success: false,
                message: t("settings.saveError"),
            });
            expect(await regenerateSyncToken(locale)).toEqual({
                success: false,
                message: t("sync.regenerateError"),
            });
            expect(mocks.revalidate).not.toHaveBeenCalled();
            expect(mocks.tag).not.toHaveBeenCalled();
            expect(mocks.log).toHaveBeenCalledTimes(2);
        }
    );
    it.each(["ko", "ja", "en"] as const)(
        "increments the session token version once for %s",
        async (locale) => {
            expect((await regenerateSyncToken(locale)).success).toBe(true);
            expect(mocks.update).toHaveBeenCalledExactlyOnceWith({
                where: { id: 7 },
                data: { syncTokenVersion: { increment: 1 } },
            });
            // 언어 경로는 언어 없는 경로로 넘겨지므로 그 경로를 비웁니다.
            expect(mocks.revalidate).toHaveBeenCalledWith("/bookmarklet");
        }
    );
    it.each(["ko", "ja", "en"] as const)(
        "requires login to clear the preference with %s copy",
        async (locale) => {
            mocks.session.mockResolvedValue({});
            const t = createTranslator(getMessages(locale));
            expect(await clearPreferredArcade(4, locale)).toEqual({
                success: false,
                message: t("onboarding.error.loginRequired"),
            });
            expect(mocks.updateMany).not.toHaveBeenCalled();
        }
    );
    it.each([NaN, Infinity, 1.5, "4", null])(
        "rejects malformed arcade %s before clearing",
        async (input) => {
            expect((await clearPreferredArcade(input as number)).success).toBe(
                false
            );
            expect(mocks.updateMany).not.toHaveBeenCalled();
        }
    );
    it("clears only when that arcade is still the session user's preference", async () => {
        mocks.updateMany.mockResolvedValue({ count: 1 });
        const t = createTranslator(getMessages("ja"));
        expect(await clearPreferredArcade(4, "ja")).toEqual({
            success: true,
            message: t("arcades.preferredCleared"),
        });
        expect(mocks.updateMany).toHaveBeenCalledExactlyOnceWith({
            where: { id: 7, preferredArcadeId: 4 },
            data: { preferredArcadeId: null },
        });
        expect(mocks.update).not.toHaveBeenCalled();
        expect(mocks.tag.mock.calls).toEqual([
            [CACHE_TAGS.arcades],
            [getUserProfileTag(7)],
        ]);
        expect(mocks.revalidate.mock.calls).toEqual([
            ["/gamecenter"],
            ["/profile/7"],
            ["/profile/settings"],
        ]);
    });
    it.each(["ko", "ja", "en"] as const)(
        "normalizes clear errors in %s without invalidation",
        async (locale) => {
            mocks.updateMany.mockRejectedValue(
                new Error("database unavailable")
            );
            const t = createTranslator(getMessages(locale));
            expect(await clearPreferredArcade(4, locale)).toEqual({
                success: false,
                message: t("arcades.unsetPreferredFailed"),
            });
            expect(mocks.revalidate).not.toHaveBeenCalled();
            expect(mocks.tag).not.toHaveBeenCalled();
            expect(mocks.log).toHaveBeenCalledOnce();
        }
    );
    it("언어 값이 잘못되어도 같은 경로를 비운다", async () => {
        await regenerateSyncToken("invalid" as Locale);
        expect(mocks.revalidate).toHaveBeenCalledWith("/bookmarklet");
    });
    it("언어를 넘기지 않아도 로그인을 확인하고 한국어로 답한다", async () => {
        mocks.session.mockResolvedValueOnce({});
        expect((await setPreferredArcade(4)).success).toBe(false);
        expect(mocks.arcade).not.toHaveBeenCalled();
        mocks.session.mockResolvedValueOnce({});
        expect(await regenerateSyncToken()).toEqual({
            success: false,
            message: "로그인이 필요합니다.",
        });
        expect(mocks.update).not.toHaveBeenCalled();
        expect((await setPreferredArcade(4)).success).toBe(true);
        expect(await regenerateSyncToken()).toEqual({
            success: true,
            message:
                "동기화 토큰을 재발급했습니다. 북마클릿을 다시 등록해주세요.",
        });
    });
});
