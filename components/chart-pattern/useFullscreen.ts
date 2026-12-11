"use client";

import {
    type RefObject,
    useCallback,
    useEffect,
    useRef,
    useState,
} from "react";

const RESUME_DELAY_MS = 300;

/** off는 보통, native는 브라우저 전체화면, fill은 화면 채우기입니다(요소 전체화면이 없는 iPhone Safari 대신 씁니다). */
export type FullscreenMode = "off" | "native" | "fill";

/**
 * 채보 뷰어 전체화면이며 낙하형 무대와 전체 악보 띠가 같이 씁니다.
 * 브라우저 전체화면(Fullscreen API)을 먼저 쓰고, 없으면 화면을 채우는 고정 배치로 대신합니다(Esc로 나갑니다).
 * 보기 전환은 뷰어를 새로 마운트해 전체화면 요소가 사라집니다. 그래서 전체화면이던 채 전환하면 새 뷰어가 `resume.start`로
 * 마운트 때 다시 들어가고(전환 클릭의 사용자 동작이 아직 살아 있습니다, 막히면 화면 채우기), 바뀔 때마다 `resume.onChange`로 알립니다.
 */
export function useFullscreen(
    ref: RefObject<HTMLElement | null>,
    resume?: { start: boolean; onChange: (active: boolean) => void }
) {
    const [mode, setMode] = useState<FullscreenMode>("off");
    // 마운트 때의 값만 봅니다. 뒤에 부모 값이 바뀌어도(이미 전체화면인 뷰어를) 다시 토글하지 않습니다.
    const [startOnMount] = useState(resume?.start ?? false);
    const settled = useRef(!startOnMount);
    const onChange = resume?.onChange;

    useEffect(() => {
        const sync = () => {
            if (document.fullscreenElement === ref.current) return;
            setMode((current) => (current === "native" ? "off" : current));
        };
        document.addEventListener("fullscreenchange", sync);
        return () => document.removeEventListener("fullscreenchange", sync);
    }, [ref]);

    // 화면 채우기는 브라우저가 Esc를 잡아 주지 않으므로 직접 닫고, 뒤 페이지 스크롤을 막습니다.
    useEffect(() => {
        if (mode !== "fill") return;
        const close = (event: KeyboardEvent) => {
            if (event.key === "Escape") setMode("off");
        };
        const overflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        window.addEventListener("keydown", close);
        return () => {
            document.body.style.overflow = overflow;
            window.removeEventListener("keydown", close);
        };
    }, [mode]);

    // 마운트 때 이어 들어가기가 끝나기 전의 꺼짐은 알리지 않습니다(알리면 부모가 전체화면이 끝난 것으로 압니다).
    useEffect(() => {
        if (!settled.current) {
            if (mode === "off") return;
            settled.current = true;
        }
        onChange?.(mode !== "off");
    }, [mode, onChange]);

    const toggle = useCallback(async () => {
        const element = ref.current;
        if (!element) return;
        if (mode === "native") {
            await document.exitFullscreen().catch(() => undefined);
            setMode("off");
            return;
        }
        if (mode === "fill") {
            setMode("off");
            return;
        }
        if (typeof element.requestFullscreen === "function") {
            try {
                await element.requestFullscreen();
                setMode("native");
                return;
            } catch {
                // 막히면(권한, 브라우저) 화면 채우기로 대신합니다.
            }
        }
        setMode("fill");
    }, [mode, ref]);

    const startedRef = useRef(false);
    useEffect(() => {
        if (!startOnMount || startedRef.current) return;
        startedRef.current = true;
        // 옛 뷰어의 전체화면 요소가 빠진 직후에 들어가면 브라우저가 그 종료를 뒤늦게 처리해 새 전체화면까지 닫습니다(Chrome).
        // 전환 클릭의 사용자 동작은 몇 초 살아 있으므로 종료가 끝난 뒤에 들어갑니다.
        window.setTimeout(() => void toggle(), RESUME_DELAY_MS);
    }, [startOnMount, toggle]);

    return { mode, active: mode !== "off", toggle };
}
