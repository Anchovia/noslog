import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AnnouncementRowSkeleton } from "@/features/announcements/components/announcement-row";
import { EventCardSkeleton } from "@/features/events/components/event-parts";

const SITE = join(process.cwd(), "app/(site)");
const read = (path: string) => readFileSync(join(SITE, path), "utf8");

describe("스켈레톤 없던 라우트", () => {
    it("하위 라우트가 없는 곳은 loading.tsx 를 둔다", () => {
        for (const route of [
            "announcements/[slug]",
            "bingo/[id]",
            "developer",
            "exams",
            "exams/[slug]",
            "gamecenter/[slug]/cabinets/[id]",
            "music/[index]/[difficulty]/pattern",
        ])
            expect(existsSync(join(SITE, route, "loading.tsx")), route).toBe(
                true
            );
    });

    it("하위 라우트가 있는 곳은 틀이 번지지 않게 페이지 안 Suspense 를 쓴다", () => {
        for (const route of ["events", "events/[id]", "privacy", "terms"]) {
            expect(existsSync(join(SITE, route, "loading.tsx")), route).toBe(
                false
            );
            expect(read(`${route}/page.tsx`), route).toContain("<Suspense");
        }
    });

    it("인증 라우트와 통합 서열표 안내 경로에는 스켈레톤을 만들지 않는다", () => {
        for (const route of ["login", "onboarding", "authorize"])
            expect(
                existsSync(
                    join(process.cwd(), "app/(auth)", route, "loading.tsx")
                ),
                route
            ).toBe(false);
        expect(existsSync(join(SITE, "tiers/[slug]/loading.tsx"))).toBe(false);
    });

    it("공지 줄 · 이벤트 카드 자리는 글자 자리 막대와 사진 자리만 쓰고 스피너는 넣지 않는다", () => {
        for (const html of [
            renderToStaticMarkup(createElement(AnnouncementRowSkeleton)),
            renderToStaticMarkup(createElement(EventCardSkeleton)),
        ]) {
            expect(html).toContain("nl-skeleton-text");
            expect(html).toContain('aria-hidden="true"');
            expect(html).not.toContain("nl-spinner");
        }
        expect(
            renderToStaticMarkup(createElement(EventCardSkeleton))
        ).toContain("nl-event-banner nl-skeleton");
    });
});

// 격자 열 수는 실제 CSS의 폭별 열 수를 읽어, 스켈레톤이 같은 격자 클래스를 쓰고 마지막 줄이 비지 않는지 봅니다.
function columnsAt(css: string, selector: string, width: number) {
    let columns = 1;
    const rule = new RegExp(
        `(?:@media \\(min-width: (\\d+)px\\) \\{\\s*)?\\.noslog-ui \\${selector}\\s*\\{[^}]*?grid-template-columns:\\s*(?:repeat\\((\\d+),|minmax\\(0, 1fr\\))`,
        "g"
    );
    const found = [...css.matchAll(rule)]
        .map((match) => ({
            min: Number(match[1] ?? 0),
            columns: match[2] ? Number(match[2]) : 1,
        }))
        .sort((a, b) => a.min - b.min);
    for (const item of found) if (width >= item.min) columns = item.columns;
    return columns;
}

describe("스켈레톤 격자 열 수", () => {
    const WIDTHS = [375, 672, 1056, 1920];
    const css = (name: string) =>
        readFileSync(join(process.cwd(), "app/styles", name), "utf8");
    const source = (path: string) =>
        readFileSync(join(process.cwd(), path), "utf8");
    const skeletonCount = (path: string, gridClass: string) => {
        const text = source(path);
        const at = text.indexOf(`"${gridClass}"`);
        expect(at, `${path} 에 ${gridClass}`).toBeGreaterThan(-1);
        const match = /length:\s*(\d+)/.exec(text.slice(at));
        expect(match).not.toBeNull();
        return Number(match![1]);
    };

    it("검정 목록은 실제와 같은 격자 클래스를 쓰고 구역별 타일 수가 실제 줄 수를 만든다", () => {
        const exams = css("exams.css");
        const columns = WIDTHS.map((width) =>
            columnsAt(exams, ".nl-exam-list__grid", width)
        );
        expect(columns).toEqual([2, 3, 6, 6]);
        const text = source("features/exams/components/exam-list.tsx");
        expect(text).toContain('className="nl-exam-list__grid"');
        const skeleton = source(
            "features/exams/components/exam-list-skeleton.tsx"
        );
        expect(skeleton).toContain('className="nl-exam-list__grid"');
        const tiles = Object.fromEntries(
            [...skeleton.matchAll(/(\w+): (\d+),/g)]
                .filter(([, name]) =>
                    ["basic", "recital", "event"].includes(name)
                )
                .map(([, name, count]) => [name, Number(count)])
        );
        expect(tiles).toEqual({ basic: 10, recital: 10, event: 8 });
        const rows = (width: number) => {
            const cols = columnsAt(exams, ".nl-exam-list__grid", width);
            return Object.values(tiles).reduce(
                (sum, count) => sum + Math.ceil(count / cols),
                0
            );
        };
        // 폰은 5 + 5 + 4, 태블릿은 4 + 4 + 3, 데스크톱은 2 + 2 + 2입니다.
        expect([rows(375), rows(672), rows(1056)]).toEqual([14, 11, 6]);
    });

    it("이벤트 카드는 실제와 같은 격자 클래스를 쓰고 모든 폭에서 마지막 줄이 비지 않는다", () => {
        const events = css("events.css");
        const columns = WIDTHS.map((width) =>
            columnsAt(events, ".nl-events__cards", width)
        );
        expect(columns).toEqual([1, 2, 3, 3]);
        const count = skeletonCount(
            "features/announcements/components/news-loading.tsx",
            "nl-events__cards"
        );
        for (const value of columns) expect(count % value).toBe(0);
    });
});

// 면은 실제 화면이 면(배경 면 토큰)을 입힌 상자 클래스를 스켈레톤도 같은 클래스로 쓰는지 봅니다.
describe("스켈레톤 면", () => {
    const read = (path: string) =>
        readFileSync(join(process.cwd(), path), "utf8");
    const allCss = readdirSync(join(process.cwd(), "app/styles"))
        .filter((name) => name.endsWith(".css"))
        .map((name) => read(`app/styles/${name}`))
        .join("\n");
    const hasFace = (className: string) => {
        const rule = new RegExp(
            `\\.noslog-ui \\.${className}\\s*\\{[^}]*?background:\\s*var\\(--nl-surface-`
        );
        return rule.test(allCss);
    };
    const cases: [string, string[], string[]][] = [
        [
            "features/music/components/music-detail-loading.tsx",
            ["nl-detail-box"],
            [
                "features/music/components/music-ranking-panel.tsx",
                "features/music/components/community-opinions.tsx",
                "features/music/components/community-tier-votes.tsx",
                "features/music/components/pattern-evaluation-form.tsx",
            ],
        ],
        [
            "features/profile/components/profile-loading.tsx",
            ["nl-profile-section", "nl-profile-pinned__card"],
            [
                "features/profile/components/profile-pinned.tsx",
                "features/achievements/components/profile-achievements.tsx",
            ],
        ],
        [
            "features/profile/components/profile-pattern-skill.tsx",
            ["nl-profile-section"],
            ["features/profile/components/profile-pattern-skill.tsx"],
        ],
        [
            "features/exams/components/exam-dashboard.tsx",
            ["nl-exam-stages", "nl-exam-conditions", "nl-exam-stage__row"],
            [
                "features/exams/components/exam-stages.tsx",
                "features/exams/components/exam-pass-conditions.tsx",
            ],
        ],
        [
            "features/arcades/components/arcade-loading.tsx",
            ["nl-arcade-cabinet-screen__box", "nl-arcade-result"],
            [
                "features/arcades/components/arcade-cabinet-page.tsx",
                "features/arcades/components/arcade-result-card.tsx",
            ],
        ],
    ];
    for (const [skeleton, faces, reals] of cases)
        for (const face of faces)
            it(`${skeleton} 는 면 클래스 ${face} 를 실제와 같이 쓴다`, () => {
                expect(hasFace(face), `${face} 의 면 규칙`).toBe(true);
                expect(
                    reals.some((path) => read(path).includes(face)),
                    `실제 화면에 ${face}`
                ).toBe(true);
                expect(read(skeleton)).toContain(face);
            });

    it("프로필 개요의 구역마다 면 클래스와 함께 스켈레톤에 있다", () => {
        const profile = read("features/profile/components/profile-loading.tsx");
        for (const section of [
            "nl-profile-pinned",
            "nl-profile-achievements",
            "nl-profile-contribution",
        ])
            expect(profile, section).toContain(`nl-profile-section ${section}`);
        expect(
            read("features/profile/components/profile-pattern-skill.tsx")
        ).toContain("nl-profile-section nl-profile-pattern");
    });

    it("빙고 미션 구역과 오락실 구역 띠도 스켈레톤에 있다", () => {
        expect(
            read("features/bingos/components/bingo-detail-page.tsx")
        ).toMatch(/BingoDetailSkeleton[\s\S]*nl-bingo-missions/);
        const arcade = read("features/arcades/components/arcade-loading.tsx");
        expect(arcade).toContain("nl-arcade-panel__band");
        expect(arcade).toContain("nl-arcade-panel__section");
    });
});

// 구역과 격자와 줄 수는 실제 구역 목록과 스켈레톤 구역 목록이 같은지, 격자가 실제 규칙(7행)과 맞는지 봅니다.
describe("스켈레톤 구역 목록과 격자 모양", () => {
    const read = (path: string) =>
        readFileSync(join(process.cwd(), path), "utf8");
    const profile = read("features/profile/components/profile-loading.tsx");
    const body = (name: string, source = profile) => {
        const at = source.indexOf(name);
        expect(at, name).toBeGreaterThan(-1);
        return source.slice(at);
    };

    it("프로필 개요 구역 8개가 실제와 같다", () => {
        const real = read(
            "features/profile/components/public-profile-page.tsx"
        );
        const realSections = [
            "ProfilePinned",
            "ProfileProgress",
            "ProfilePlaysList",
            "ProfileLevels",
            "ProfileAchievements",
            "ProfileContribution",
        ];
        for (const name of realSections) expect(real, name).toContain(name);
        const overview = body("export default function ProfileLoading");
        for (const name of [
            "nl-profile-headline-face",
            "<PinnedSkeleton />",
            "<ProgressSkeleton />",
            'plays("best"',
            'plays("recent"',
            "<ProfileLevelsSkeleton",
            "<AchievementsSideSkeleton />",
            "<ContributionSideSkeleton />",
        ])
            expect(overview, name).toContain(name);
    });

    it("프로필 통계 구역이 실제 순서와 같다", () => {
        const real = read("features/profile/components/profile-stats.tsx");
        const order = [
            "ProfilePatternSkillBox",
            "ProfileJudgementSummary",
            "ProfileRankDistribution",
            "ProfileLevels",
        ];
        for (const name of order) expect(real).toContain(name);
        const stats = body(
            "export function ProfileStatsTabSkeleton",
            read("features/profile/components/profile-stats-tab-skeleton.tsx")
        );
        const found = [
            "<ProfilePatternSkillSkeleton />",
            "nl-profile-judgement",
            "nl-profile-ranks",
            '<ProfileLevelsSkeleton variant="full"',
        ].map((name) => stats.indexOf(name));
        expect(found.every((at) => at > -1)).toBe(true);
        expect([...found].sort((a, b) => a - b)).toEqual(found);
        expect(stats).toContain("profile.totalNotes");
        expect(stats).toContain("profile.playCountLabel");
    });

    it("활동 달력은 실제 격자 클래스를 쓰고 칸 수가 7행의 배수이며 한 해를 덮는다", () => {
        const css = read("app/styles/profile.css");
        expect(css).toMatch(
            /\.nl-profile-calendar__grid \{[^}]*grid-template-rows: repeat\(7,/
        );
        const activitySource = read(
            "features/profile/components/profile-activity-tab-skeleton.tsx"
        );
        const activity = body(
            "export function ProfileActivityTabSkeleton",
            activitySource
        );
        const weeks = Number(
            /CALENDAR_WEEKS = (\d+)/.exec(activitySource)?.[1]
        );
        expect(weeks).toBeGreaterThanOrEqual(53);
        expect(activity).toContain("nl-profile-calendar__grid");
        expect(activity).toContain("CALENDAR_WEEKS * 7");
        expect(activity).toContain("PROFILE_ACTIVITY_BATCH_SIZE");
    });

    it("업적은 실제 기본 보기(작은 격자)로 정의 수만큼 그린다", () => {
        const tab = body(
            "export function ProfileAchievementsTabSkeleton",
            read(
                "features/profile/components/profile-achievements-tab-skeleton.tsx"
            )
        );
        expect(tab).toContain("length: ACHIEVEMENT_DEFINITIONS.length");
        expect(tab).toContain('value="small"');
        expect(tab).toContain("nl-achievement-grid");
        expect(tab).not.toContain("nl-achievement-list");
        expect(
            read("features/achievements/components/achievements-page.tsx")
        ).toContain('useState<"list" | "small" | "dense">("small")');
    });

    it("문서 스켈레톤은 실제 블록 종류를 모두 그린다", () => {
        const schema = read("features/privacy/schemas/privacy-copy-schema.ts");
        const kinds = [...schema.matchAll(/z\.literal\("(\w+)"\)/g)].map(
            (match) => match[1]
        );
        expect(kinds.length).toBeGreaterThanOrEqual(6);
        const loading =
            read("features/privacy/components/policy-skeleton-blocks.tsx") +
            read("features/privacy/components/policy-loading.tsx");
        for (const kind of kinds)
            if (kind !== "paragraph")
                expect(loading, kind).toContain(`case "${kind}"`);
    });

    it("프로필 상위 폴백은 현재 탭의 스켈레톤을 그린다", () => {
        const fallback = body("export function ProfileLoadingForTab");
        for (const tab of ["records", "stats", "achievements", "activity"])
            expect(fallback, tab).toContain(`"${tab}"`);
        expect(read("app/(site)/profile/[id]/loading.tsx")).toContain(
            "ProfileLoadingForTab"
        );
        for (const tab of ["records", "stats", "achievements", "activity"])
            expect(
                existsSync(
                    join(
                        process.cwd(),
                        `app/(site)/profile/[id]/${tab}/loading.tsx`
                    )
                ),
                tab
            ).toBe(true);
    });
});
