import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
    session: {
        id: 9 as number | undefined,
        profileCompleted: false as boolean | undefined,
        locale: undefined as "ko" | "ja" | "en" | undefined,
        onboardingReturnTo: undefined as string | undefined,
        save: vi.fn(),
        destroy: vi.fn(),
    },
    getSession: vi.fn(),
    userFindUnique: vi.fn(),
    userFindFirst: vi.fn(),
    userUpdate: vi.fn(),
    updateTag: vi.fn(),
    redirect: vi.fn(),
    logServerError: vi.fn(),
}));

vi.mock("@/lib/session", () => ({
    default: mocks.getSession,
    getUncheckedSession: mocks.getSession,
}));
vi.mock("@/lib/db", () => ({
    default: {
        user: {
            findUnique: mocks.userFindUnique,
            findFirst: mocks.userFindFirst,
            update: mocks.userUpdate,
        },
    },
}));
vi.mock("next/cache", () => ({ updateTag: mocks.updateTag }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/observability/server", () => ({
    logServerError: mocks.logServerError,
}));

import {
    checkNickname,
    completeOnboarding,
} from "@/app/(auth)/onboarding/actions";
import { GET as completeOnboardingSession } from "@/app/(auth)/onboarding/complete/route";
import { proxy } from "@/proxy";

function onboardingForm(
    username = "carol",
    country = "ko-KR",
    locale?: string
) {
    const formData = new FormData();
    formData.set("username", username);
    formData.set("country", country);
    formData.set("ageConfirmed", "true");
    formData.set("termsAccepted", "true");
    if (locale) formData.set("locale", locale);
    return formData;
}

describe("최초 프로필 설정", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.session.id = 9;
        mocks.session.profileCompleted = false;
        mocks.session.locale = undefined;
        mocks.session.onboardingReturnTo = undefined;
        mocks.getSession.mockResolvedValue(mocks.session);
        mocks.userFindUnique.mockResolvedValue({
            profileCompletedAt: new Date("2026-07-19"),
        });
        mocks.userUpdate.mockResolvedValue({ id: 9 });
    });

    it("이용약관 동의가 없으면 저장하지 않는다", async () => {
        const refused = onboardingForm();
        refused.delete("termsAccepted");
        expect(await completeOnboarding(refused)).toMatchObject({
            success: false,
        });
        expect(mocks.userUpdate).not.toHaveBeenCalled();
    });

    it("만 14세 이상 확인이 없으면 저장하지 않는다", async () => {
        const formData = onboardingForm();
        formData.delete("ageConfirmed");
        const result = await completeOnboarding(formData);

        expect(result).toMatchObject({ success: false });
        expect(mocks.userUpdate).not.toHaveBeenCalled();
    });

    it("닉네임과 국가를 저장하고 온보딩을 완료한다", async () => {
        await completeOnboarding(onboardingForm());

        expect(mocks.userUpdate).toHaveBeenCalledWith({
            where: { id: 9, profileCompletedAt: null },
            data: {
                username: "carol",
                country: "ko-KR",
                locale: "ko",
                hideNostalgiaName: false,
                hideDiscordName: false,
                hidePreferredArcade: false,
                hidePlayCount: false,
                hidePlayActivity: false,
                hidePlayScores: false,
                profileCompletedAt: expect.any(Date),
                termsAcceptedAt: expect.any(Date),
            },
        });
        expect(mocks.session.profileCompleted).toBe(true);
        expect(mocks.session.save).toHaveBeenCalledOnce();
        expect(mocks.redirect).toHaveBeenCalledWith("/ko");
    });

    it("가입 화면에서 켠 공개 설정만 공개로 저장하고 나머지는 숨긴다", async () => {
        const formData = onboardingForm();
        formData.set("showNostalgiaName", "false");
        formData.set("showDiscordIdentity", "true");
        formData.set("showPreferredArcade", "false");
        formData.set("showPlayCount", "true");
        formData.set("showPlayActivity", "false");
        formData.set("showPlayScores", "false");
        await completeOnboarding(formData);

        expect(mocks.userUpdate).toHaveBeenCalledWith({
            where: { id: 9, profileCompletedAt: null },
            data: expect.objectContaining({
                hideNostalgiaName: true,
                hideDiscordName: false,
                hidePreferredArcade: true,
                hidePlayCount: false,
                hidePlayActivity: true,
                hidePlayScores: true,
            }),
        });
    });

    it("한 글자 닉네임을 허용한다", async () => {
        await completeOnboarding(onboardingForm("n"));

        expect(mocks.userUpdate).toHaveBeenCalledWith({
            where: { id: 9, profileCompletedAt: null },
            data: {
                username: "n",
                country: "ko-KR",
                locale: "ko",
                hideNostalgiaName: false,
                hideDiscordName: false,
                hidePreferredArcade: false,
                hidePlayCount: false,
                hidePlayActivity: false,
                hidePlayScores: false,
                profileCompletedAt: expect.any(Date),
                termsAcceptedAt: expect.any(Date),
            },
        });
    });

    it("일본 지역을 선택해도 영어 표시와 원래 목적지를 유지한다", async () => {
        mocks.session.onboardingReturnTo = "/ko/bookmarklet";
        await completeOnboarding(
            onboardingForm("Ｎos 한글カナ", "ja-JP", "en")
        );
        expect(mocks.userUpdate).toHaveBeenCalledWith({
            where: { id: 9, profileCompletedAt: null },
            data: expect.objectContaining({
                username: "Ｎos 한글カナ",
                country: "ja-JP",
                locale: "en",
            }),
        });
        expect(mocks.session.locale).toBe("en");
        expect(mocks.session.onboardingReturnTo).toBeUndefined();
        expect(mocks.redirect).toHaveBeenCalledWith("/en/bookmarklet");
    });

    it.each(["hello😀", "name\\nnext", "<script>"])(
        "허용하지 않은 닉네임 %s을 저장하지 않는다",
        async (name) => {
            const result = await completeOnboarding(onboardingForm(name));
            expect(result?.success).toBe(false);
            expect(mocks.userUpdate).not.toHaveBeenCalled();
        }
    );

    it("지원하지 않는 국가는 저장하지 않는다", async () => {
        await expect(
            completeOnboarding(onboardingForm("carol", "unknown"))
        ).resolves.toEqual(
            expect.objectContaining({
                success: false,
                message: "입력한 정보를 확인해주세요.",
            })
        );
        expect(mocks.userUpdate).not.toHaveBeenCalled();
    });

    it("서버 검증 오류를 현재 언어의 필드 오류로 반환한다", async () => {
        await expect(
            completeOnboarding(onboardingForm("", "", "ja"))
        ).resolves.toEqual({
            success: false,
            message: "入力内容をご確認ください。",
            fieldErrors: {
                username: ["ニックネームを入力してください。"],
                country: ["国・地域を選択してください。"],
            },
        });
    });

    it("중복 닉네임을 일반 저장 오류와 구분한다", async () => {
        mocks.userUpdate.mockRejectedValueOnce({ code: "P2002" });

        await expect(completeOnboarding(onboardingForm())).resolves.toEqual({
            success: false,
            message: "이미 사용 중인 닉네임입니다.",
            fieldErrors: { username: ["이미 사용 중인 닉네임입니다."] },
        });
        expect(mocks.logServerError).not.toHaveBeenCalled();
    });

    // 닉네임 미리 확인(온보딩)은 저장 때 고유 제약과 같은 기준으로 하고, 내 계정은 빼고 찾습니다.
    it("쓸 수 있는 닉네임이면 알려 준다", async () => {
        mocks.userFindFirst.mockResolvedValueOnce(null);

        await expect(checkNickname("  carol ", "ko")).resolves.toEqual({
            available: true,
            message: "사용할 수 있는 닉네임입니다.",
        });
        expect(mocks.userFindFirst).toHaveBeenCalledWith({
            where: { username: "carol", NOT: { id: 9 } },
            select: { id: true },
        });
    });

    it("다른 계정이 쓰는 닉네임이면 중복 문구를 돌려준다", async () => {
        mocks.userFindFirst.mockResolvedValueOnce({ id: 3 });

        await expect(checkNickname("carol", "en")).resolves.toEqual({
            available: false,
            message: "That nickname is already in use.",
        });
    });

    it("로그인하지 않았거나 규칙에 맞지 않으면 DB 를 찾지 않는다", async () => {
        mocks.session.id = undefined;
        await expect(checkNickname("carol", "ko")).resolves.toMatchObject({
            available: false,
        });
        mocks.session.id = 9;
        await expect(checkNickname("a<b", "ko")).resolves.toMatchObject({
            available: false,
        });
        expect(mocks.userFindFirst).not.toHaveBeenCalled();
    });

    it("예상하지 못한 저장 오류를 구조화해 기록한다", async () => {
        const error = new Error("database unavailable");
        mocks.userUpdate.mockRejectedValueOnce(error);

        await expect(completeOnboarding(onboardingForm())).resolves.toEqual({
            success: false,
            message: "프로필 설정을 완료하지 못했습니다.",
        });
        expect(mocks.logServerError).toHaveBeenCalledWith(error, {
            event: "profile.onboarding.save.failed",
            routePath: "/onboarding",
            routeType: "action",
        });
    });

    it("미완료 사용자가 다른 화면에 접근하면 온보딩으로 보낸다", async () => {
        const response = await proxy(
            new NextRequest("http://localhost:3000/music")
        );

        expect(response?.headers.get("location")).toBe(
            "http://localhost:3000/en/onboarding"
        );
    });

    it("미완료 사용자의 기존 온보딩 경로를 언어 경로로 보낸다", async () => {
        const response = await proxy(
            new NextRequest("http://localhost:3000/onboarding")
        );

        expect(response?.headers.get("location")).toBe(
            "http://localhost:3000/en/onboarding"
        );
    });

    it("미완료 사용자는 언어별 온보딩 화면에 접근할 수 있다", async () => {
        const response = await proxy(
            new NextRequest("http://localhost:3000/ko/onboarding")
        );

        expect(response?.headers.get("x-middleware-rewrite")).toBe(
            "http://localhost:3000/onboarding"
        );
    });
    it("삭제된 계정의 세션을 해제해 로그인과 온보딩 사이의 반복 이동을 막는다", async () => {
        mocks.session.locale = "ja";
        mocks.userFindUnique.mockResolvedValue(null);
        const response = await completeOnboardingSession(
            new NextRequest("http://localhost:3000/onboarding/complete")
        );
        expect(mocks.session.destroy).toHaveBeenCalledOnce();
        expect(mocks.session.save).not.toHaveBeenCalled();
        expect(response.headers.get("location")).toBe(
            "http://localhost:3000/ja/login?error=session_expired"
        );
    });

    it("완료된 프로필 상태를 Route Handler에서 세션에 반영한다", async () => {
        const response = await completeOnboardingSession(
            new NextRequest("http://localhost:3000/onboarding/complete")
        );

        expect(mocks.session.profileCompleted).toBe(true);
        expect(mocks.session.save).toHaveBeenCalledOnce();
        expect(response.headers.get("location")).toBe(
            "http://localhost:3000/ko"
        );
    });

    it("DB 프로필이 미완료라면 설정 화면으로 되돌린다", async () => {
        mocks.userFindUnique.mockResolvedValue({ profileCompletedAt: null });

        const response = await completeOnboardingSession(
            new NextRequest("http://localhost:3000/onboarding/complete")
        );

        expect(mocks.session.save).not.toHaveBeenCalled();
        expect(response.headers.get("location")).toBe(
            "http://localhost:3000/ko/onboarding"
        );
    });
});
