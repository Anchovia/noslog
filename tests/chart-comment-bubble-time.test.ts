// @vitest-environment jsdom
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from "@testing-library/react";
import { createElement, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/(site)/music/[index]/[difficulty]/draft-actions", () => ({
    addChartComment: vi.fn(),
    deleteMyChartComment: vi.fn(),
    hideChartComment: vi.fn(),
    listChartComments: vi.fn(),
    resolveChartComment: vi.fn(),
}));
vi.mock("@/components/i18n/locale-provider", () => ({
    useLocale: () => "ko",
    useLocalizedHref: () => (href: string) => href,
    useTranslations: () => (key: string) => key,
}));

vi.stubGlobal("matchMedia", (query: string) => ({
    matches: true,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
}));

import { createPlaybackClock } from "@/components/chart-pattern/playbackClock";
import {
    ChartCommentBubble,
    type ChartCommentDraft,
} from "@/features/contributions/components/chart-comments";

afterEach(cleanup);

function setup() {
    const clock = createPlaybackClock(0);
    const mutate = vi.fn();
    const reset = vi.fn();
    function Host() {
        const [body, setBody] = useState("");
        const draft = {
            body,
            setBody,
            error: null,
            reset,
            mutation: { mutate, isPending: false },
        } as unknown as ChartCommentDraft;
        return createElement(ChartCommentBubble, {
            signedIn: true,
            returnTo: "/",
            draft,
            clock,
            onOpen: vi.fn(),
            placement: "sheet",
        });
    }
    render(createElement(Host));
    return { clock, mutate, reset };
}

// 의견 창이 열려 있는 동안 시각은 늘 지금 재생 위치이고 저장되는 시각도 표시와 같습니다.
describe("의견 창 시각이 재생 위치를 따라간다", () => {
    it("재생 위치가 바뀌면 표시 시각과 저장 시각이 같이 바뀌고 쓰던 글은 유지된다", () => {
        const { clock, mutate } = setup();
        fireEvent.click(screen.getByLabelText("contribution.comment.open"));
        expect(screen.getByText("0:00.0")).toBeTruthy();
        const input = screen.getByLabelText(
            "contribution.comment.label"
        ) as HTMLInputElement;
        fireEvent.change(input, { target: { value: "여기 박자가 어긋남" } });
        act(() => clock.set(58_340));
        expect(screen.getByText("0:58.3")).toBeTruthy();
        expect(input.value).toBe("여기 박자가 어긋남");
        act(() => clock.set(61_000));
        expect(screen.getByText("1:01.0")).toBeTruthy();
        fireEvent.submit(input.closest("form") as HTMLFormElement);
        expect(mutate).toHaveBeenCalledWith(61_000, expect.anything());
    });

    it("닫으면 쓰던 값을 버린다", () => {
        const { reset } = setup();
        fireEvent.click(screen.getByLabelText("contribution.comment.open"));
        fireEvent.click(screen.getByLabelText("common.close"));
        expect(reset).toHaveBeenCalled();
        expect(
            screen.queryByLabelText("contribution.comment.label")
        ).toBeNull();
    });
});
