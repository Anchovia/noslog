// @vitest-environment jsdom
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/(site)/profile/settings/actions", () => ({
    requestProfileAvatarUpload: vi.fn(),
}));
vi.mock("@/app/(site)/settings/actions", () => ({ saveProfile: vi.fn() }));
vi.mock("@/components/i18n/locale-provider", () => ({
    useLocale: () => "ko",
    useLocalizedHref: () => (href: string) => href,
    useTranslations: () => (key: string) => key,
}));
vi.mock(
    "@/features/achievements/components/achievement-showcase-picker",
    () => ({
        default: () => null,
    })
);
vi.mock("@/features/profile/components/pinned-records-picker", () => ({
    default: () => null,
}));
vi.mock("@/features/settings/components/arcade-picker", () => ({
    default: () => null,
}));
vi.mock("@/features/settings/components/avatar-crop-dialog", () => ({
    default: () => null,
}));
vi.mock("@/features/settings/components/unsaved-changes-guard", () => ({
    default: () => null,
}));

import ProfileSettings from "@/features/settings/components/profile-settings";

afterEach(cleanup);

const user = {
    id: 1,
    nostalgiaName: "",
    preferredArcade: null,
    achievements: [],
    pinnableRecords: [],
    profile: {
        username: "tester",
        avatar: "https://example.com/a.png",
        country: "global",
        preferredArcadeId: "",
        achievementShowcase: "",
        pinnedRecordsBasic: "",
        pinnedRecordsRecital: "",
    },
};

describe("프로필 이미지 제거 확인", () => {
    it("제거를 눌러도 확인 전에는 저장하지 않고, 취소하면 닫기만 한다", async () => {
        const submit = vi.fn().mockResolvedValue({ success: false });
        render(
            createElement(ProfileSettings, {
                user: user as never,
                arcades: [],
                submitAction: submit,
            })
        );
        fireEvent.click(
            screen.getByRole("button", { name: "settings.removePhoto" })
        );
        await screen.findByText("settings.removePhotoTitle");
        expect(submit).not.toHaveBeenCalled();
        fireEvent.click(
            screen.getByRole("button", { name: "settings.cancel" })
        );
        await waitFor(() =>
            expect(screen.queryByText("settings.removePhotoTitle")).toBeNull()
        );
        expect(submit).not.toHaveBeenCalled();
    });

    it("확인 단추를 눌러야 아바타를 비워 저장한다", async () => {
        const submit = vi.fn().mockResolvedValue({ success: false });
        render(
            createElement(ProfileSettings, {
                user: user as never,
                arcades: [],
                submitAction: submit,
            })
        );
        fireEvent.click(
            screen.getByRole("button", { name: "settings.removePhoto" })
        );
        fireEvent.click(
            await screen.findByRole("button", {
                name: "settings.removePhotoConfirm",
            })
        );
        await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
    });
});
