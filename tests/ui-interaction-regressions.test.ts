// @vitest-environment jsdom
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
} from "@testing-library/react";
import { createElement, type ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getEventWriter: vi.fn() }));

vi.mock("@/components/i18n/locale-provider", () => ({
    useLocale: () => "ko",
    useLocalizedHref: () => (href: string) => href,
    useTranslations: () => (key: string) => key,
}));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ refresh: vi.fn(), replace: vi.fn(), push: vi.fn() }),
    usePathname: () => "/",
    useSearchParams: () => new URLSearchParams(),
    redirect: vi.fn(),
}));
vi.mock("@/lib/i18n/server", () => ({
    getServerI18n: async () => ({ locale: "ko", t: (key: string) => key }),
}));
vi.mock("@/lib/session", () => ({ default: async () => ({}) }));
vi.mock("@/features/events/server/event-service", () => ({
    EVENT_WRITING_OPEN: false,
    getEventBoard: async () => ({ live: [], upcoming: [], ended: [] }),
    getEventWriter: mocks.getEventWriter,
}));
vi.mock("@/lib/metadata/site", () => ({ createPageMetadata: vi.fn() }));
vi.mock("@/app/admin/music/actions", () => ({
    saveMusicTranslation: vi.fn(),
}));
vi.mock("@/features/music/components/admin/music-metadata-forms", () => ({
    DrawerFooter: ({ onCancel }: { onCancel: () => void }) =>
        createElement("button", { type: "button", onClick: onCancel }, "취소"),
}));
vi.mock("@/components/admin/admin-drawer", () => ({
    default: ({
        open,
        children,
        footer,
    }: {
        open: boolean;
        children: ReactElement;
        footer: ReactElement;
    }) => (open ? createElement("div", null, children, footer) : null),
}));
vi.mock("@/components/ui/action-menu", () => ({
    default: ({
        items,
    }: {
        items: { label: string; onSelect: () => void }[];
    }) =>
        items.map((item) =>
            createElement(
                "button",
                { key: item.label, onClick: item.onSelect },
                item.label
            )
        ),
}));
vi.mock("@/components/ui/photo-viewer", () => ({
    default: ({ open, index }: { open: boolean; index: number }) =>
        open ? createElement("div", { role: "dialog" }, `${index}`) : null,
}));
vi.mock("@/features/achievements/components/achievement-info-badge", () => ({
    default: ({ achievementKey }: { achievementKey: string }) =>
        createElement("span", { "data-testid": "badge" }, achievementKey),
}));

class ResizeObserverStub {
    observe() {}
    disconnect() {}
}
vi.stubGlobal("ResizeObserver", ResizeObserverStub);
vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
}));

afterEach(cleanup);

describe("오락실 사진 줄", () => {
    it("사진을 누르면 크게 보기가 열린다", async () => {
        const { default: ArcadePhotos } =
            await import("@/features/arcades/components/arcade-photos");
        render(
            createElement(ArcadePhotos, {
                strip: true,
                photos: [1, 2].map((id) => ({
                    id,
                    url: `/photo-${id}.jpg`,
                    alt: `사진 ${id}`,
                })) as never,
            })
        );
        const errors: unknown[] = [];
        const onError = (event: ErrorEvent) => {
            errors.push(event.error);
            event.preventDefault();
        };
        window.addEventListener("error", onError);

        fireEvent.click(screen.getAllByRole("button")[1]);

        window.removeEventListener("error", onError);
        expect(errors).toEqual([]);
        expect(screen.getByRole("dialog").textContent).toBe("1");
    });
});

describe("글쓰기가 닫힌 이벤트 목록", () => {
    it("자격이 있어도 폰 글쓰기 버튼을 두지 않는다", async () => {
        const { default: EventBoard } =
            await import("@/features/events/components/event-board");
        const classNames: string[] = [];
        const walk = (node: unknown) => {
            if (Array.isArray(node)) return node.forEach(walk);
            const props = (node as ReactElement<Record<string, unknown>>)
                ?.props;
            if (!props) return;
            classNames.push(String(props.className));
            Object.values(props).forEach(walk);
        };

        walk(
            await EventBoard({
                phase: "live",
                board: { live: [], upcoming: [], ended: [] },
                writer: { userId: 1, eligible: true },
                search: "",
            })
        );

        expect(classNames).toContain("nl-events__filters");
        expect(classNames).not.toContain("nl-events__fab");
    });

    it("목록은 글쓰기 자격을 조회하지 않는다", async () => {
        const { default: EventsPage } =
            await import("@/app/(site)/events/page");
        const suspense = EventsPage({
            searchParams: Promise.resolve({}),
        }) as ReactElement<{ children: ReactElement }>;
        const content = suspense.props.children;

        await (content.type as (props: unknown) => Promise<unknown>)(
            content.props
        );

        expect(mocks.getEventWriter).not.toHaveBeenCalled();
    });
});

describe("공지 목록 불러오기의 분류 칩", () => {
    it("목록이 읽는 소문자 분류 주소를 쓴다", async () => {
        const { AnnouncementArchiveLoading } =
            await import("@/features/announcements/components/news-loading");
        const { announcementCategoryFromQuery } =
            await import("@/features/announcements/schemas/public-announcement-schema");
        const hrefs: string[] = [];
        const walk = (node: unknown) => {
            if (Array.isArray(node)) return node.forEach(walk);
            const props = (node as ReactElement<Record<string, unknown>>)
                ?.props;
            if (!props) return;
            for (const option of (props.options ?? []) as { href: string }[])
                hrefs.push(option.href);
            Object.values(props).forEach(walk);
        };

        walk(await AnnouncementArchiveLoading());

        const categories = hrefs
            .filter((href) => href.includes("?category="))
            .map((href) =>
                announcementCategoryFromQuery(href.split("?category=")[1])
            );
        expect(categories.length).toBeGreaterThan(0);
        expect(categories).not.toContain(undefined);
    });
});

describe("프로필 업적 줄", () => {
    it("같은 등급에서는 그 단계를 최근에 얻은 업적이 앞이다", async () => {
        const { default: ProfileAchievements } =
            await import("@/features/achievements/components/profile-achievements");
        const { ACHIEVEMENT_DEFINITIONS } =
            await import("@/features/achievements/achievement-definitions");
        const [first, second] = ACHIEVEMENT_DEFINITIONS.filter(
            (item) => Object.keys(item.thresholds).length > 1
        ).map((item) => item.key);
        const record = (key: string, tier: number, day: string) => ({
            key,
            tier,
            achievedAt: `2026-12-${day}T00:00:00.000Z`,
        });

        render(
            createElement(ProfileAchievements, {
                userId: 1,
                isOwner: true,
                summary: {
                    earned: 4,
                    total: 10,
                    showcase: [],
                    recipients: {},
                    // 서비스가 주는 순서(최근 것부터)입니다.
                    earnedRecords: [
                        record(second, 2, "20"),
                        record(first, 2, "10"),
                        record(first, 1, "05"),
                        record(second, 1, "01"),
                    ],
                },
            })
        );

        expect(
            screen
                .getAllByTestId("badge")
                .slice(0, 2)
                .map((item) => item.textContent)
        ).toEqual([second, first]);
    });
});

describe("그래프 툴팁", () => {
    it("마우스를 올려도 초점을 줬을 때와 같은 자리에 둔다", async () => {
        const { default: LineChart } =
            await import("@/components/ui/line-chart");
        document.documentElement.style.setProperty("--nl-spacing-16", "16px");
        const chart = () =>
            render(
                createElement(LineChart, {
                    label: "chart",
                    dimensionLabel: "date",
                    valueLabel: "Grd",
                    formatValue: String,
                    formatAxis: String,
                    domain: [0, 10],
                    emptyMessage: "",
                    points: [
                        {
                            id: "a",
                            dimension: "d",
                            shortDimension: "d",
                            value: 0,
                        },
                    ],
                })
            );
        const top = () => screen.getByRole("tooltip").style.top;

        const focused = chart();
        act(() =>
            focused.container
                .querySelector<HTMLButtonElement>(".nl-line-chart__target")!
                .focus()
        );
        const expected = top();
        cleanup();

        const hovered = chart();
        fireEvent.pointerMove(
            hovered.container.querySelector(".nl-line-chart__series")!,
            { clientX: 0 }
        );

        expect(top()).toBe(expected);
    });
});

describe("번역 고치기 서랍", () => {
    it("취소한 입력은 다시 열 때 남지 않는다", async () => {
        const { default: Card } =
            await import("@/features/music/components/admin/music-translation-form");
        render(
            createElement(Card, {
                musicIndex: "music-1",
                translations: [
                    { locale: "ko", title: "저장된 제목", status: "draft" },
                ],
            } as never)
        );
        const open = () => fireEvent.click(screen.getByText("한국어 고치기"));
        const input = () => screen.getByRole<HTMLInputElement>("textbox");

        open();
        fireEvent.change(input(), { target: { value: "버릴 입력" } });
        fireEvent.click(screen.getByText("취소"));
        open();

        expect(input().value).toBe("저장된 제목");
    });
});
