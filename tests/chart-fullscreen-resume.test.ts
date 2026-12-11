// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useFullscreen } from "@/components/chart-pattern/useFullscreen";

afterEach(cleanup);

function target(requestFullscreen?: () => Promise<void>) {
    const element = document.createElement("div");
    if (requestFullscreen) element.requestFullscreen = requestFullscreen;
    return { current: element };
}

// 보기 전환은 뷰어를 새로 마운트해서 전체화면 요소가 사라집니다. 새 뷰어가 마운트 때 이어 들어가는지 봅니다.
describe("채보 뷰어 전체화면 이어 가기", () => {
    it("start 이면 마운트 때 전체화면에 들어가고 켜진 뒤에 알린다", async () => {
        const request = vi.fn().mockResolvedValue(undefined);
        const onChange = vi.fn();
        const el = target(request);
        const { result } = renderHook(() =>
            useFullscreen(el, { start: true, onChange })
        );
        await waitFor(() => expect(result.current.mode).toBe("native"));
        expect(request).toHaveBeenCalledTimes(1);
        expect(onChange).not.toHaveBeenCalledWith(false);
        expect(onChange).toHaveBeenLastCalledWith(true);
    });

    it("전체화면 API 가 막히면 화면 채우기로 이어 간다", async () => {
        const onChange = vi.fn();
        const el = target(() => Promise.reject(new Error("blocked")));
        const { result } = renderHook(() =>
            useFullscreen(el, { start: true, onChange })
        );
        await waitFor(() => expect(result.current.mode).toBe("fill"));
        expect(onChange).not.toHaveBeenCalledWith(false);
        expect(onChange).toHaveBeenLastCalledWith(true);
    });

    it("start 가 아니면 들어가지 않고 꺼짐을 알린다", () => {
        const request = vi.fn().mockResolvedValue(undefined);
        const onChange = vi.fn();
        const el = target(request);
        const { result } = renderHook(() =>
            useFullscreen(el, { start: false, onChange })
        );
        expect(request).not.toHaveBeenCalled();
        expect(result.current.mode).toBe("off");
        expect(onChange).toHaveBeenLastCalledWith(false);
    });

    it("이미 전체화면인 뷰어는 부모 값이 바뀌어도 다시 토글하지 않는다", async () => {
        const request = vi.fn().mockResolvedValue(undefined);
        const el = target(request);
        const onChange = vi.fn();
        const { result, rerender } = renderHook(
            ({ start }) => useFullscreen(el, { start, onChange }),
            { initialProps: { start: false } }
        );
        await act(async () => {
            await result.current.toggle();
        });
        expect(result.current.mode).toBe("native");
        rerender({ start: true });
        await act(async () => {});
        expect(request).toHaveBeenCalledTimes(1);
        expect(result.current.mode).toBe("native");
    });
});
