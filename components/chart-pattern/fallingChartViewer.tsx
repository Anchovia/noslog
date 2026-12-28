"use client";

import * as Popover from "@radix-ui/react-popover";
import {
    Maximize,
    Minimize,
    Pause,
    Play,
    RotateCcw,
    Settings,
    Upload,
    Volume2,
} from "lucide-react";
import {
    type ChangeEvent,
    type CSSProperties,
    type ReactNode,
    useCallback,
    useEffect,
    useEffectEvent,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
} from "react";
import type { Application, Graphics } from "pixi.js";

import { useTranslations } from "@/components/i18n/locale-provider";
import { Checkbox } from "@/components/ui/checkbox";
import CompactSelect from "@/components/ui/compact-select";
import { useViewerDefaults } from "@/components/chart-pattern/useViewerDefaults";
import { overlayPosition } from "@/components/ui/overlay-position";
import { StatusMessage } from "@/components/ui/status-message";
import { loadPixi } from "@/lib/chart-pattern/loadPixi";
import {
    METRONOME_SCHEDULE_INTERVAL_MS,
    scheduleMetronomeClicks,
} from "@/lib/chart-pattern/metronome";
import {
    getApproachDurationMs,
    getChartPlaybackDurationMs,
    prepareChartPlaybackNotes,
} from "@/lib/chart-pattern/playback";
import type { ChartDocument } from "@/lib/chart-pattern/schema";
import {
    formatEditorTime,
    getBeatMarkers,
    getMeasureMarkers,
} from "@/lib/chart-pattern/timing";

import { renderPlaybackFrame, setHandGuide } from "./fallingChartDraw";
import ChartViewerHead from "./chartViewerHead";
import { createPlaybackClock, type PlaybackClock } from "./playbackClock";
import { useFullscreen } from "./useFullscreen";
import { useMetronomeVolume } from "./useMetronomeVolume";
import { useStrictPerformance } from "./useStrictPerformance";
interface FallingChartViewerProps {
    document: ChartDocument;
    /** 밖에서 재생 위치를 옮기는 요청입니다(채보 의견 시각, 주소 `?t=`). key가 바뀔 때마다 옮기고 처음 그릴 때도 한 번 옮깁니다. */
    seekRequest?: { timeMs: number; key: number } | null;
    /** 진행 막대 눈금입니다(채보 의견 시각) */
    markers?: readonly number[];
    onTimeChange?: (timeMs: number) => void;
    /** 전체화면일 때만 무대 안 오른쪽 위에 겹치는 자리입니다(보기 전환, 의견 말풍선) */
    overlay?: ReactNode;
    /** 인라인 머리 줄 오른쪽 끝에 놓는 도구입니다(의견 말풍선, 보기 전환). 전체 악보 머리와 순서가 같습니다. */
    headStart?: ReactNode;
    headEnd?: ReactNode;
    /** 값이 바뀔 때마다 재생을 멈춥니다(의견 쓰기 상자를 열 때) */
    pauseRequest?: number;
    /** 보기를 전환할 때 전체화면을 이어 갑니다. */
    resumeFullscreen?: { start: boolean; onChange: (active: boolean) => void };
}

interface PlaybackClockAnchor {
    startedAt: number;
    offsetMs: number;
}

/**
 * 무대는 한 가지 그림입니다. 16:9 논리 크기에 그리고 화면 폭에 맞춰 통째로 줄입니다.
 * 그래서 어느 기기에서나 원근, 노트 간격, 두께, 내려오는 비율이 같고 크기만 다릅니다.
 */
const STAGE_WIDTH = 1280;
const STAGE_HEIGHT = 720;
const NOTE_SPEED_MIN = 1;
const NOTE_SPEED_MAX = 4;
const noteSpeedOptions = Array.from({ length: 31 }, (_, index) => {
    const value = (NOTE_SPEED_MIN + index * 0.1).toFixed(1);
    return { value, label: value };
});
const noteSpeedBarOptions = noteSpeedOptions.map((option) => ({
    ...option,
    shortLabel: `${option.value}×`,
}));
/** 화살표와 폰 두 번 두드리기는 한 마디씩 움직입니다(초 단위는 박 사이에 멈춥니다).
 * 되감기는 그 마디 처음으로 가고, 처음에서 이만큼 안이면 앞 마디 처음으로 갑니다(이어서 누르면 계속 뒤로 갑니다) */
const MEASURE_BACK_SNAP_MS = 300;
/** 두 번으로 치는 간격입니다. */
const DOUBLE_TAP_WINDOW_MS = 300;
/** 재생 중 조작 줄을 숨기기까지 가만히 있는 시간입니다. 동영상 플레이어와 같은 문법을 따릅니다. */
const OVERLAY_IDLE_MS = 3_000;

/** 재생 중 60ms마다 바뀌는 시각을 쓰는 자리만 다시 그립니다. */
function AtPlaybackTime({
    clock,
    children,
}: {
    clock: PlaybackClock;
    children: (timeMs: number) => ReactNode;
}) {
    return children(
        useSyncExternalStore(clock.subscribe, clock.get, clock.get)
    );
}

export default function FallingChartViewer({
    document,
    seekRequest,
    markers,
    onTimeChange,
    overlay,
    headStart,
    headEnd,
    pauseRequest,
    resumeFullscreen,
}: FallingChartViewerProps) {
    const t = useTranslations();
    const hostRef = useRef<HTMLDivElement | null>(null);
    const screenRef = useRef<HTMLDivElement | null>(null);
    const fullscreen = useFullscreen(screenRef, resumeFullscreen);
    const [overlayIdle, setOverlayIdle] = useState(false);
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [volumeOpen, setVolumeOpen] = useState(false);
    const panelOpen = settingsOpen || volumeOpen;
    // 설정 창을 닫으려고 무대를 누른 것은 재생과 일시정지로 치지 않습니다(동영상 플레이어처럼)
    const closedSettingsRef = useRef(false);
    // 누르기 시작(pointerdown)에 기록합니다. iOS Safari의 click에는 pointerType이 없고, 손가락으로 바깥을 누르면
    // Radix는 창 닫힘을 click 때로 미뤄 무대 click이 먼저 옵니다. 그래서 click 대신 누르기 시작을 봅니다.
    const pressRef = useRef<{ touch: boolean; settingsOpen: boolean }>({
        touch: false,
        settingsOpen: false,
    });
    const idleTimerRef = useRef<number | null>(null);
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const objectUrlRef = useRef<string | null>(null);
    const isPlayingRef = useRef(false);
    const currentTimeRef = useRef(0);
    const durationRef = useRef(getChartPlaybackDurationMs(document));
    const noteSpeedRef = useRef(2);
    // 박자선 계산에는 최신 타이밍이 필요합니다. 렌더 루프(Pixi 틱)는 문서가 바뀌어도 다시 만들지 않으므로 최신 타이밍을 ref로 봅니다.
    const timingRef = useRef({
        points: document.timingPoints,
        ticksPerQuarter: document.ticksPerQuarter,
    });
    // 타이밍이 바뀌면 멈춰 있어도 다시 그립니다(아래 frameKey)
    const timingVersionRef = useRef(0);
    useEffect(() => {
        timingRef.current = {
            points: document.timingPoints,
            ticksPerQuarter: document.ticksPerQuarter,
        };
        timingVersionRef.current += 1;
    }, [document.ticksPerQuarter, document.timingPoints]);
    const strictPerformanceRef = useRef(false);
    const clockAnchorRef = useRef<PlaybackClockAnchor | null>(null);
    const lastUiUpdateRef = useRef(0);
    const metronomeContextRef = useRef<AudioContext | null>(null);
    const scheduledThroughMsRef = useRef(0);
    const [clock] = useState(createPlaybackClock);
    const [audioDurationMs, setAudioDurationMs] = useState(0);
    const [isPlaying, setIsPlaying] = useState(false);
    // 화면 설정의 채보 뷰어 기본값을 따르되, 이 방문에서 바꾸기 전에는 기본값을 그대로 씁니다.
    const [viewerDefaults] = useViewerDefaults();
    const [noteSpeedChoice, setNoteSpeedChoice] = useState<number | null>(null);
    const [metronomeChoice, setMetronomeEnabled] = useState<boolean | null>(
        null
    );
    useEffect(() => {
        setHandGuide(viewerDefaults.handGuide);
    }, [viewerDefaults.handGuide]);
    const noteSpeed = noteSpeedChoice ?? viewerDefaults.noteSpeed;
    const metronomeEnabled = metronomeChoice ?? viewerDefaults.metronome;
    const setNoteSpeed = (next: number | ((speed: number) => number)) =>
        setNoteSpeedChoice((choice) =>
            typeof next === "function"
                ? next(choice ?? viewerDefaults.noteSpeed)
                : next
        );
    const [metronomeVolume, setMetronomeVolume] = useMetronomeVolume();
    const [strictPerformance, setStrictPerformance] = useStrictPerformance();
    const [fileName, setFileName] = useState<string | null>(null);
    const [audioError, setAudioError] = useState<string | null>(null);
    const preparedNotes = useMemo(
        () => prepareChartPlaybackNotes(document),
        [document]
    );
    const chartDurationMs = useMemo(
        () => getChartPlaybackDurationMs(document),
        [document]
    );
    const durationMs = Math.max(chartDurationMs, audioDurationMs);
    const measureTimes = useMemo(
        () =>
            getMeasureMarkers(
                document.timingPoints,
                document.ticksPerQuarter,
                chartDurationMs
            ).map((marker) => marker.timeMs),
        [chartDurationMs, document.ticksPerQuarter, document.timingPoints]
    );

    useEffect(() => {
        durationRef.current = durationMs;
    }, [durationMs]);

    // 조작 줄은 인라인과 전체화면이 같습니다. 재생 중 3초 가만히 있으면 숨기고, 움직이거나 누르면 바로 다시 보입니다(움직임 없이)
    const wakeOverlay = useCallback(() => {
        setOverlayIdle(false);
        if (idleTimerRef.current !== null)
            window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = window.setTimeout(
            () => setOverlayIdle(true),
            OVERLAY_IDLE_MS
        );
    }, []);
    useEffect(
        () => () => {
            if (idleTimerRef.current !== null)
                window.clearTimeout(idleTimerRef.current);
        },
        []
    );
    // 설정 창이 열려 있는 동안은 숨기지 않습니다.
    const overlayHidden = isPlaying && overlayIdle && !panelOpen;
    // 마우스가 무대를 벗어나면 재생 중에는 바로 숨깁니다(유튜브와 같습니다)
    const hideOverlay = useCallback(() => {
        if (idleTimerRef.current !== null)
            window.clearTimeout(idleTimerRef.current);
        setOverlayIdle(true);
    }, []);
    function stepNoteSpeed(delta: number) {
        setNoteSpeed((speed) =>
            Math.min(
                NOTE_SPEED_MAX,
                Math.max(NOTE_SPEED_MIN, Math.round((speed + delta) * 10) / 10)
            )
        );
    }

    const applyPauseRequest = useEffectEvent(() => {
        if (isPlayingRef.current) pausePlayback();
    });
    useEffect(() => {
        if (pauseRequest) applyPauseRequest();
    }, [pauseRequest]);

    const applySeekRequest = useEffectEvent((timeMs: number) => seek(timeMs));
    useEffect(() => {
        if (seekRequest) applySeekRequest(seekRequest.timeMs);
    }, [seekRequest]);

    useEffect(() => {
        if (!onTimeChange) return;
        onTimeChange(clock.get());
        return clock.subscribe(() => onTimeChange(clock.get()));
    }, [clock, onTimeChange]);

    useEffect(() => {
        noteSpeedRef.current = noteSpeed;
    }, [noteSpeed]);

    useEffect(() => {
        strictPerformanceRef.current = strictPerformance;
    }, [strictPerformance]);

    // 음원을 골라도 그림 엔진은 다시 만들지 않으므로, 렌더 루프는 음원 시각을 이 함수로 읽습니다.
    const readAudioTimeMs = useEffectEvent(() => {
        const audio = audioRef.current;
        return audio && fileName && !audio.paused
            ? audio.currentTime * 1_000
            : null;
    });

    useEffect(() => {
        const host = hostRef.current;
        if (!host) return;
        let disposed = false;
        let application: Application | null = null;
        let scene: Graphics | null = null;
        let resizeObserver: ResizeObserver | null = null;

        void (async () => {
            const pixi = await loadPixi();
            if (disposed) return;
            const nextApplication = new pixi.Application();
            await nextApplication.init({
                resizeTo: host,
                // 폰처럼 작게 줄여 그려도 선이 뭉개지지 않게 기기 픽셀 밀도로 그립니다.
                resolution: window.devicePixelRatio || 1,
                autoDensity: true,
                antialias: true,
                backgroundAlpha: 0,
                preference: "webgl",
                autoStart: true,
            });
            if (disposed) {
                nextApplication.destroy(true);
                return;
            }
            application = nextApplication;
            scene = new pixi.Graphics();
            nextApplication.stage.addChild(scene);
            host.replaceChildren(nextApplication.canvas);
            // resizeTo는 창 크기 변화만 봅니다. 창은 그대로인데 무대 상자만 바뀌는 전체화면 진입과 나감도 따라갑니다.
            resizeObserver = new ResizeObserver(() => nextApplication.resize());
            resizeObserver.observe(host);

            // 그릴 내용을 정하는 값이 지난 프레임과 같으면 다시 그리지 않습니다. 멈춰 있을 때 매 프레임 모든 노트를 돌지 않게 하려는 것입니다.
            let lastFrameKey = "";
            nextApplication.ticker.add(() => {
                if (!scene || !application) return;
                const now = performance.now();
                if (isPlayingRef.current) {
                    const audioTimeMs = readAudioTimeMs();
                    if (audioTimeMs !== null) {
                        currentTimeRef.current = audioTimeMs;
                    } else if (clockAnchorRef.current) {
                        currentTimeRef.current =
                            clockAnchorRef.current.offsetMs +
                            (now - clockAnchorRef.current.startedAt);
                    }
                    if (currentTimeRef.current >= durationRef.current) {
                        currentTimeRef.current = durationRef.current;
                        isPlayingRef.current = false;
                        clockAnchorRef.current = null;
                        setIsPlaying(false);
                    }
                    if (now - lastUiUpdateRef.current >= 60) {
                        lastUiUpdateRef.current = now;
                        clock.set(currentTimeRef.current);
                    }
                }
                // 16:9 논리 무대를 화면에 맞게 줄여 가운데에 놓습니다(무대 상자가 16:9 라 보통 여백이 없습니다)
                const scale = Math.min(
                    application.screen.width / STAGE_WIDTH,
                    application.screen.height / STAGE_HEIGHT
                );
                scene.scale.set(scale);
                scene.position.set(
                    (application.screen.width - STAGE_WIDTH * scale) / 2,
                    (application.screen.height - STAGE_HEIGHT * scale) / 2
                );
                const approachDurationMs = getApproachDurationMs(
                    noteSpeedRef.current
                );
                const playhead = currentTimeRef.current;
                const frameKey = `${playhead}|${application.screen.width}|${application.screen.height}|${approachDurationMs}|${strictPerformanceRef.current}|${timingVersionRef.current}`;
                if (frameKey === lastFrameKey) return;
                lastFrameKey = frameKey;
                renderPlaybackFrame({
                    graphics: scene,
                    notes: preparedNotes,
                    currentTimeMs: playhead,
                    approachDurationMs,
                    width: STAGE_WIDTH,
                    height: STAGE_HEIGHT,
                    strictPerformance: strictPerformanceRef.current,
                    beatTimes: getBeatMarkers(
                        timingRef.current.points,
                        timingRef.current.ticksPerQuarter,
                        playhead,
                        playhead + approachDurationMs
                    ).map((beat) => beat.timeMs),
                });
            });
        })();

        return () => {
            disposed = true;
            resizeObserver?.disconnect();
            application?.destroy(true);
            host.replaceChildren();
        };
    }, [clock, preparedNotes]);

    useEffect(
        () => () => {
            if (objectUrlRef.current) {
                URL.revokeObjectURL(objectUrlRef.current);
            }
            void metronomeContextRef.current?.close();
            metronomeContextRef.current = null;
        },
        []
    );

    useEffect(() => {
        if (!isPlaying || !metronomeEnabled) return;

        const interval = window.setInterval(() => {
            const context = metronomeContextRef.current;
            if (!context) return;

            const audio = audioRef.current;
            let playbackTimeMs = currentTimeRef.current;
            if (audio && fileName && !audio.paused) {
                playbackTimeMs = audio.currentTime * 1_000;
            } else if (clockAnchorRef.current) {
                playbackTimeMs =
                    clockAnchorRef.current.offsetMs +
                    (performance.now() - clockAnchorRef.current.startedAt);
            }

            scheduledThroughMsRef.current = scheduleMetronomeClicks({
                context,
                timingPoints: document.timingPoints,
                ticksPerQuarter: document.ticksPerQuarter,
                currentMs: playbackTimeMs,
                scheduledThroughMs: scheduledThroughMsRef.current,
                rate: 1,
                volume: metronomeVolume,
            });
        }, METRONOME_SCHEDULE_INTERVAL_MS);

        return () => window.clearInterval(interval);
    }, [
        document.ticksPerQuarter,
        document.timingPoints,
        fileName,
        isPlaying,
        metronomeEnabled,
        metronomeVolume,
    ]);

    function getMetronomeContext() {
        if (!metronomeContextRef.current) {
            metronomeContextRef.current = new AudioContext();
        }
        return metronomeContextRef.current;
    }

    function togglePlayback() {
        if (isPlayingRef.current) pausePlayback();
        else void startPlayback();
    }

    // 키보드는 유튜브와 같습니다. 스페이스는 재생과 일시정지, 왼쪽과 오른쪽 화살표는 한 마디 이동입니다.
    // `Shift + >`와 `<`는 노트 속도를 0.1 씩 바꿉니다(유튜브의 속도 단축키 자리).
    // 글 입력, 버튼, 막대, 셀렉트에 포커스가 있으면 그 부품의 원래 동작을 둡니다(두 번 눌리지 않게)
    const handleKey = useEffectEvent((event: KeyboardEvent) => {
        if (
            event.defaultPrevented ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey
        )
            return;
        const target = event.target as HTMLElement | null;
        if (
            target?.closest(
                "input, textarea, select, button, a, [contenteditable], [role=button], [role=radio], [role=checkbox], [role=slider], [role=combobox], [role=option], [role=menuitem], [role=dialog]"
            )
        )
            return;
        if (event.key === " ") {
            event.preventDefault();
            togglePlayback();
        } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            seekMeasure(event.key === "ArrowLeft" ? -1 : 1);
        } else if (event.key === ">" || event.key === "<") {
            event.preventDefault();
            stepNoteSpeed(event.key === ">" ? 0.1 : -0.1);
        } else return;
        wakeOverlay();
    });
    useEffect(() => {
        const listener = (event: KeyboardEvent) => handleKey(event);
        window.addEventListener("keydown", listener);
        return () => window.removeEventListener("keydown", listener);
    }, []);

    // 무대를 누르면 마우스는 누를 때마다 재생과 일시정지를 오갑니다. 손가락은 두 번 두드리면 그쪽 절반으로 한 마디 움직이고,
    // 한 번이면 두 번째를 기다렸다가(300ms) 재생과 일시정지를 오갑니다.
    const tapRef = useRef<{ time: number; timer: number | null }>({
        time: 0,
        timer: null,
    });
    function handleStageTap(side: -1 | 1) {
        const tap = tapRef.current;
        const now = performance.now();
        if (tap.timer !== null && now - tap.time < DOUBLE_TAP_WINDOW_MS) {
            window.clearTimeout(tap.timer);
            tap.timer = null;
            // 이어서 두드리면 계속 이동합니다.
            tap.time = now;
            seekMeasure(side);
            tap.timer = window.setTimeout(() => {
                tap.timer = null;
            }, DOUBLE_TAP_WINDOW_MS);
            return;
        }
        tap.time = now;
        tap.timer = window.setTimeout(() => {
            tap.timer = null;
            togglePlayback();
        }, DOUBLE_TAP_WINDOW_MS);
    }
    useEffect(
        () => () => {
            if (tapRef.current.timer !== null)
                window.clearTimeout(tapRef.current.timer);
        },
        []
    );

    function pausePlayback() {
        const audio = audioRef.current;
        if (audio && fileName) {
            audio.pause();
            currentTimeRef.current = audio.currentTime * 1_000;
        } else if (clockAnchorRef.current) {
            currentTimeRef.current =
                clockAnchorRef.current.offsetMs +
                (performance.now() - clockAnchorRef.current.startedAt);
        }
        clockAnchorRef.current = null;
        isPlayingRef.current = false;
        setIsPlaying(false);
        clock.set(currentTimeRef.current);
    }

    async function startPlayback() {
        if (currentTimeRef.current >= durationRef.current - 10) {
            seek(0);
        }
        if (metronomeEnabled) {
            await getMetronomeContext().resume();
        }
        scheduledThroughMsRef.current = currentTimeRef.current - 1;
        const audio = audioRef.current;
        if (audio && fileName) {
            audio.currentTime = Math.min(
                currentTimeRef.current / 1_000,
                Number.isFinite(audio.duration) ? audio.duration : Infinity
            );
            try {
                await audio.play();
            } catch {
                setAudioError(t("chart.audioError"));
                return;
            }
        } else {
            clockAnchorRef.current = {
                startedAt: performance.now(),
                offsetMs: currentTimeRef.current,
            };
        }
        isPlayingRef.current = true;
        setIsPlaying(true);
        wakeOverlay();
    }

    // 한 마디 이동은 앞으로는 다음 마디 처음, 뒤로는 그 마디 처음으로 갑니다(처음 가까이면 앞 마디 처음). 마디가 없으면 끝이나 처음으로 갑니다.
    function seekMeasure(direction: -1 | 1) {
        const now = currentTimeRef.current;
        if (direction > 0) {
            const next = measureTimes.find((timeMs) => timeMs > now + 1);
            seek(next ?? durationRef.current);
            return;
        }
        const previous = measureTimes.findLast(
            (timeMs) => timeMs <= now - MEASURE_BACK_SNAP_MS
        );
        seek(previous ?? 0);
    }

    function seek(nextTimeMs: number) {
        const next = Math.min(durationRef.current, Math.max(0, nextTimeMs));
        currentTimeRef.current = next;
        scheduledThroughMsRef.current = next - 1;
        clock.set(next);
        const audio = audioRef.current;
        if (audio && fileName && Number.isFinite(audio.duration)) {
            audio.currentTime = Math.min(next / 1_000, audio.duration);
        }
        if (isPlayingRef.current && !fileName) {
            clockAnchorRef.current = {
                startedAt: performance.now(),
                offsetMs: next,
            };
        }
    }

    async function updateMetronomeEnabled(enabled: boolean) {
        if (enabled) {
            await getMetronomeContext().resume();
            scheduledThroughMsRef.current = currentTimeRef.current - 1;
        }
        setMetronomeEnabled(enabled);
    }

    function loadAudio(event: ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        pausePlayback();
        if (objectUrlRef.current) {
            URL.revokeObjectURL(objectUrlRef.current);
        }
        const url = URL.createObjectURL(file);
        objectUrlRef.current = url;
        setFileName(file.name);
        setAudioDurationMs(0);
        setAudioError(null);
        currentTimeRef.current = 0;
        clock.set(0);
        if (audioRef.current) {
            audioRef.current.src = url;
            audioRef.current.load();
        }
    }

    // 메트로놈 음량은 672 이상이면 조작 줄(노트 속도 왼쪽)에 그대로 두고, 672 미만이면 스피커 단추를 눌러 뜨는 창 안에 둡니다. CSS가 한쪽 단추만 보이게 합니다.
    const volumeControl = (
        <label className="nl-chart-stage__option nl-chart-stage__volume">
            <Volume2 className="nl-icon nl-muted" aria-hidden />
            <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={metronomeVolume}
                onChange={(event) =>
                    setMetronomeVolume(Number(event.target.value))
                }
                aria-label={t("chart.metronomeVolume")}
                className="nl-chart-stage__seek"
            />
            <span className="nl-metric-value nl-chart-stage__percent">
                {metronomeVolume}%
            </span>
        </label>
    );

    // 재생 막대는 조작 줄 맨 위 한 줄에 폭 가득 놓습니다(유튜브처럼)
    const seekTrack = (
        <div className="nl-chart-stage__seek-track">
            <AtPlaybackTime clock={clock}>
                {(currentTimeMs) => (
                    <>
                        <input
                            type="range"
                            min="0"
                            max={Math.max(1, durationMs)}
                            step="10"
                            value={Math.min(currentTimeMs, durationMs)}
                            onChange={(event) =>
                                seek(Number(event.target.value))
                            }
                            aria-label={t("chart.position")}
                            className="nl-chart-stage__seek"
                        />
                        <span
                            aria-hidden
                            className="nl-chart-stage__progress"
                            style={
                                {
                                    "--nl-seek-at": Math.min(
                                        1,
                                        Math.max(
                                            0,
                                            currentTimeMs /
                                                Math.max(1, durationMs)
                                        )
                                    ),
                                } as CSSProperties
                            }
                        />
                    </>
                )}
            </AtPlaybackTime>
            {/* 의견 시각 눈금을 누르면 의견 목록의 그 시각으로 갑니다. */}
            {markers?.map((timeMs, index) => (
                <span
                    key={`${timeMs}-${index}`}
                    aria-hidden
                    className="nl-chart-stage__marker"
                    style={
                        {
                            "--nl-marker-at": Math.min(
                                1,
                                Math.max(0, timeMs / Math.max(1, durationMs))
                            ),
                        } as CSSProperties
                    }
                />
            ))}
        </div>
    );
    // 떠 있는 창과 셀렉트 목록은 전체화면이면 전체화면 요소 안에 띄우고(밖에 뜨면 안 보입니다), 인라인이면 문서에 띄웁니다(무대에 잘리지 않게)
    const layerContainer = fullscreen.active ? screenRef.current : undefined;

    return (
        <>
            <AtPlaybackTime clock={clock}>
                {(currentTimeMs) => (
                    <ChartViewerHead
                        currentMs={currentTimeMs}
                        durationMs={durationMs}
                        fullscreen={fullscreen}
                        toolsStart={headStart}
                        toolsEnd={headEnd}
                        hideTimeAndFullscreen={fullscreen.active}
                    />
                )}
            </AtPlaybackTime>
            <section className="nl-chart-stage">
                <div
                    ref={screenRef}
                    className="nl-chart-stage__screen"
                    data-fullscreen={
                        fullscreen.active ? fullscreen.mode : undefined
                    }
                    data-idle={overlayHidden || undefined}
                    onPointerMove={wakeOverlay}
                    onPointerDown={wakeOverlay}
                    onPointerLeave={(event) => {
                        if (
                            event.pointerType === "mouse" &&
                            isPlayingRef.current &&
                            !panelOpen
                        )
                            hideOverlay();
                    }}
                >
                    {/* 무대를 누르면 재생과 일시정지를 오갑니다(동영상 플레이어처럼). 키보드는 재생 버튼으로 조작합니다. */}
                    <div
                        className="nl-chart-stage__canvas"
                        onPointerDownCapture={(event) => {
                            pressRef.current = {
                                touch: event.pointerType === "touch",
                                settingsOpen: panelOpen,
                            };
                        }}
                        onClick={(event) => {
                            const press = pressRef.current;
                            pressRef.current = {
                                touch: false,
                                settingsOpen: false,
                            };
                            if (
                                closedSettingsRef.current ||
                                press.settingsOpen
                            ) {
                                closedSettingsRef.current = false;
                                return;
                            }
                            const native = event.nativeEvent as PointerEvent;
                            if (press.touch || native.pointerType === "touch") {
                                const rect =
                                    event.currentTarget.getBoundingClientRect();
                                handleStageTap(
                                    event.clientX - rect.left < rect.width / 2
                                        ? -1
                                        : 1
                                );
                                return;
                            }
                            togglePlayback();
                        }}
                    >
                        <AtPlaybackTime clock={clock}>
                            {(currentTimeMs) => (
                                <div
                                    ref={hostRef}
                                    role="img"
                                    aria-label={t("chart.fallingAria", {
                                        time: formatEditorTime(currentTimeMs),
                                    })}
                                    className="nl-chart-stage__host"
                                />
                            )}
                        </AtPlaybackTime>
                    </div>
                    {overlay && fullscreen.active ? (
                        <div className="nl-chart-stage__corner">{overlay}</div>
                    ) : null}
                    {/* 조작 줄은 유튜브 시청 페이지와 같게 무대 아래쪽에 겹칩니다. 인라인과 전체화면이 같은 줄을 씁니다.
                    구성은 재생 막대 한 줄, 재생, 처음으로, 시각과 길이, 노트 속도, 설정, 전체화면입니다. */}
                    <div
                        className="nl-chart-stage__overlay"
                        hidden={overlayHidden}
                        onFocus={wakeOverlay}
                    >
                        {seekTrack}
                        <div className="nl-chart-stage__bar">
                            <button
                                type="button"
                                className="nl-chart-stage__media-button"
                                onClick={() =>
                                    isPlaying
                                        ? pausePlayback()
                                        : void startPlayback()
                                }
                                aria-label={
                                    isPlaying
                                        ? t("chart.pause")
                                        : t("chart.play")
                                }
                            >
                                {isPlaying ? (
                                    <Pause
                                        className="nl-icon"
                                        fill="currentColor"
                                    />
                                ) : (
                                    <Play
                                        className="nl-icon"
                                        fill="currentColor"
                                    />
                                )}
                            </button>
                            <button
                                type="button"
                                className="nl-chart-stage__media-button nl-chart-stage__restart"
                                onClick={() => {
                                    pausePlayback();
                                    seek(0);
                                }}
                                aria-label={t("chart.restart")}
                            >
                                <RotateCcw className="nl-icon" />
                            </button>
                            <span className="nl-metric-value nl-chart-stage__time">
                                <AtPlaybackTime clock={clock}>
                                    {formatEditorTime}
                                </AtPlaybackTime>
                                {" / "}
                                {formatEditorTime(durationMs)}
                            </span>
                            <div className="nl-chart-stage__volume-wide">
                                {volumeControl}
                            </div>
                            <Popover.Root
                                open={volumeOpen}
                                onOpenChange={setVolumeOpen}
                            >
                                <Popover.Trigger asChild>
                                    <button
                                        type="button"
                                        className="nl-chart-stage__media-button nl-chart-stage__volume-button"
                                        aria-label={t("chart.metronomeVolume")}
                                    >
                                        <Volume2 className="nl-icon" />
                                    </button>
                                </Popover.Trigger>
                                <Popover.Portal container={layerContainer}>
                                    <div className="noslog-ui">
                                        <Popover.Content
                                            side="top"
                                            align="end"
                                            sideOffset={
                                                overlayPosition.sideOffset
                                            }
                                            collisionPadding={
                                                overlayPosition.collisionPadding
                                            }
                                            className="nl-floating-panel nl-chart-stage__settings"
                                            onPointerDownOutside={(event) => {
                                                const target = event.detail
                                                    .originalEvent
                                                    .target as Element | null;
                                                closedSettingsRef.current =
                                                    Boolean(
                                                        target?.closest(
                                                            ".nl-chart-stage__canvas"
                                                        )
                                                    );
                                            }}
                                        >
                                            {volumeControl}
                                        </Popover.Content>
                                    </div>
                                </Popover.Portal>
                            </Popover.Root>
                            {/* 노트 속도는 누르면 목록이 바로 뜨는 공용 셀렉트입니다(672 미만은 숨고 설정 창 줄이 대신합니다) */}
                            <div className="nl-chart-stage__speed">
                                <CompactSelect
                                    label={`${t("chart.noteSpeed")} ${noteSpeed.toFixed(1)}`}
                                    value={noteSpeed.toFixed(1)}
                                    onValueChange={(value) =>
                                        setNoteSpeed(Number(value))
                                    }
                                    container={layerContainer}
                                    size="sm"
                                    className="nl-chart-stage__speed-select nl-metric-value"
                                    options={noteSpeedBarOptions}
                                />
                            </div>
                            {/* 설정은 톱니 버튼이고 조작 줄 위에 떠 있는 창을 엽니다. */}
                            <Popover.Root
                                open={settingsOpen}
                                onOpenChange={setSettingsOpen}
                            >
                                <Popover.Trigger asChild>
                                    <button
                                        type="button"
                                        className="nl-chart-stage__media-button"
                                        aria-label={t("chart.settings")}
                                    >
                                        <Settings className="nl-icon" />
                                    </button>
                                </Popover.Trigger>
                                <Popover.Portal container={layerContainer}>
                                    {/* 문서에 띄울 때도 공용 스타일 범위(.noslog-ui) 안에 둡니다. 더보기 메뉴와 같은 방식입니다. */}
                                    <div className="noslog-ui">
                                        <Popover.Content
                                            side="top"
                                            align="end"
                                            sideOffset={
                                                overlayPosition.sideOffset
                                            }
                                            collisionPadding={
                                                overlayPosition.collisionPadding
                                            }
                                            className="nl-floating-panel nl-chart-stage__settings"
                                            onPointerDownOutside={(event) => {
                                                const target = event.detail
                                                    .originalEvent
                                                    .target as Element | null;
                                                closedSettingsRef.current =
                                                    Boolean(
                                                        target?.closest(
                                                            ".nl-chart-stage__canvas"
                                                        )
                                                    );
                                            }}
                                        >
                                            <div className="nl-chart-stage__option nl-chart-stage__option--speed">
                                                <span className="nl-control nl-muted">
                                                    {t("chart.noteSpeed")}
                                                </span>
                                                <CompactSelect
                                                    label={t("chart.noteSpeed")}
                                                    value={noteSpeed.toFixed(1)}
                                                    onValueChange={(value) =>
                                                        setNoteSpeed(
                                                            Number(value)
                                                        )
                                                    }
                                                    container={layerContainer}
                                                    options={noteSpeedOptions}
                                                />
                                            </div>
                                            <Checkbox
                                                label={t("chart.metronome")}
                                                checked={metronomeEnabled}
                                                onChange={(event) =>
                                                    void updateMetronomeEnabled(
                                                        event.target.checked
                                                    )
                                                }
                                            />
                                            <Checkbox
                                                label={t(
                                                    "chart.strictPerformance"
                                                )}
                                                checked={strictPerformance}
                                                onChange={(event) =>
                                                    setStrictPerformance(
                                                        event.target.checked
                                                    )
                                                }
                                            />
                                            {/* 로컬 음원은 브라우저 안에서만 재생합니다(올리지 않습니다) */}
                                            <div className="nl-chart-stage__audio">
                                                <label className="nl-button nl-button--secondary">
                                                    <Upload
                                                        className="nl-icon"
                                                        aria-hidden
                                                    />
                                                    {t("chart.localAudio")}
                                                    <input
                                                        type="file"
                                                        accept="audio/mpeg,audio/ogg,audio/wav,audio/flac,audio/mp4"
                                                        onChange={loadAudio}
                                                        className="sr-only"
                                                    />
                                                </label>
                                                <p className="nl-metadata nl-muted nl-chart-stage__file">
                                                    {fileName ??
                                                        t("chart.audioHelp")}
                                                </p>
                                            </div>
                                        </Popover.Content>
                                    </div>
                                </Popover.Portal>
                            </Popover.Root>
                            <button
                                type="button"
                                className="nl-chart-stage__media-button"
                                onClick={() => void fullscreen.toggle()}
                                aria-label={t(
                                    fullscreen.active
                                        ? "chart.exitFullscreen"
                                        : "chart.fullscreen"
                                )}
                            >
                                {fullscreen.active ? (
                                    <Minimize className="nl-icon" />
                                ) : (
                                    <Maximize className="nl-icon" />
                                )}
                            </button>
                        </div>
                    </div>
                </div>
                {audioError ? (
                    <StatusMessage
                        severity="danger"
                        role="alert"
                        title={audioError}
                    />
                ) : null}
                <audio
                    ref={audioRef}
                    preload="metadata"
                    onLoadedMetadata={(event) =>
                        setAudioDurationMs(
                            Math.round(event.currentTarget.duration * 1_000)
                        )
                    }
                    onEnded={() => {
                        isPlayingRef.current = false;
                        clockAnchorRef.current = null;
                        setIsPlaying(false);
                    }}
                />
            </section>
        </>
    );
}
