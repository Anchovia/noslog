import type { TierBrowserEntry } from "@/features/tiers/schemas/tier-browser-schema";
import { hasFullComboLamp, isPianist } from "@/lib/music/clear-mark";
import { getJacketCandidates } from "@/lib/music/jackets";
import { tierValueColor } from "@/lib/music/tier-value-color";
import type { TierGoal } from "@/lib/tiers/tier-scope";
import { formatTierValue, isTierGoalAchieved } from "@/lib/tiers/tier-scope";

/**
 * 서열표 이미지(JPEG)를 브라우저 캔버스로 그려 내보냅니다.
 * 폭은 1200이고 한 줄 자켓은 12개이며 한 장에 500곡까지 담습니다. 색과 글자와 여백은 모두 지금 페이지의 토큰을 읽어 씁니다.
 * (화면 카드와 같은 규칙으로 달성 테두리, 미달성 흑백, 자켓 위 띠, 오른쪽 아래 난이도 판을 그립니다).
 */
export const TIER_EXPORT_MAX = 500;
const TIER_EXPORT_WIDTH = 1200;
const TIER_EXPORT_COLUMNS = 12;

/**
 * 창의 기본 구간은 지금 조건의 구간이 한 장(500곡)에 들면 전부이고, 넘으면 위(높은 구간)부터 이어서 500곡 안까지입니다.
 * 가장 큰 구간도 500 안(434)이라 구간 하나는 늘 담깁니다.
 */
export function defaultExportBands(
    bands: { value: number; totalCount: number }[],
    max = TIER_EXPORT_MAX
) {
    const total = bands.reduce((sum, band) => sum + band.totalCount, 0);
    if (total <= max) return bands.map((band) => band.value);
    const picked: number[] = [];
    let sum = 0;
    for (const band of bands) {
        if (sum + band.totalCount > max) break;
        picked.push(band.value);
        sum += band.totalCount;
    }
    return picked;
}
const JPEG_QUALITY = 0.9;
const JACKET_LOADS = 8;

export interface TierExportBand {
    value: number;
    entries: TierBrowserEntry[];
}

export interface TierExportInput {
    /** 토큰을 읽을 기준 요소입니다(.noslog-ui 안) */
    host: HTMLElement;
    title: string;
    subtitle: string | null;
    date: string;
    url: string;
    bands: TierExportBand[];
    goal: TierGoal;
    stripValue: (entry: TierBrowserEntry) => string | null;
    achievedLabel: (count: number, total: number) => string;
    showNames: boolean;
    /** 로그인하고 `내 달성 표시`를 켰을 때 쓰는 테두리, 흑백, 띠, 구간 달성 수입니다. */
    showAchievement: boolean;
}

function tokenReader(host: HTMLElement) {
    const probe = document.createElement("span");
    probe.style.position = "absolute";
    probe.style.visibility = "hidden";
    host.appendChild(probe);
    const hostStyle = getComputedStyle(host);
    return {
        color(expression: string) {
            probe.style.color = "";
            probe.style.color = expression;
            return getComputedStyle(probe).color;
        },
        px(name: string) {
            return parseFloat(hostStyle.getPropertyValue(name)) || 0;
        },
        raw(name: string) {
            return hostStyle.getPropertyValue(name).trim();
        },
        family: hostStyle.fontFamily,
        dispose() {
            probe.remove();
        },
    };
}

function loadImage(url: string) {
    return new Promise<HTMLImageElement | null>((resolve) => {
        const image = new Image();
        if (
            new URL(url, window.location.href).origin !== window.location.origin
        )
            image.crossOrigin = "anonymous";
        image.decoding = "async";
        image.onload = () => resolve(image);
        image.onerror = () => resolve(null);
        image.src = url;
    });
}

async function loadJacket(entry: TierBrowserEntry) {
    for (const url of getJacketCandidates(
        entry.chart.music.index,
        entry.chart.music.background
    )) {
        const image = await loadImage(url);
        if (image) return image;
    }
    return null;
}

async function loadJackets(entries: TierBrowserEntry[]) {
    const images = new Map<string, HTMLImageElement | null>();
    const indexes = [
        ...new Set(entries.map((entry) => entry.chart.music.index)),
    ];
    let next = 0;
    await Promise.all(
        Array.from(
            { length: Math.min(JACKET_LOADS, indexes.length) },
            async () => {
                while (next < indexes.length) {
                    const index = indexes[next++];
                    const entry = entries.find(
                        (item) => item.chart.music.index === index
                    )!;
                    images.set(index, await loadJacket(entry));
                }
            }
        )
    );
    return images;
}

function roundedRect(
    context: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number
) {
    context.beginPath();
    context.roundRect(x, y, width, height, radius);
}

function ellipsize(
    context: CanvasRenderingContext2D,
    text: string,
    width: number
) {
    if (context.measureText(text).width <= width) return text;
    let end = text.length;
    while (
        end > 0 &&
        context.measureText(`${text.slice(0, end)}…`).width > width
    )
        end--;
    return `${text.slice(0, end)}…`;
}

/** 자켓 그림만 흑백으로 바꿉니다. 캔버스 filter를 못 쓰는 브라우저도 같게 화소를 직접 바꿉니다. */
function desaturate(
    context: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number
) {
    const left = Math.round(x);
    const top = Math.round(y);
    const side = Math.round(size);
    const pixels = context.getImageData(left, top, side, side);
    const data = pixels.data;
    for (let index = 0; index < data.length; index += 4) {
        const gray =
            0.2126 * data[index] +
            0.7152 * data[index + 1] +
            0.0722 * data[index + 2];
        data[index] = data[index + 1] = data[index + 2] = gray;
    }
    context.putImageData(pixels, left, top);
}

export async function drawTierImage(input: TierExportInput) {
    const tokens = tokenReader(input.host);
    try {
        const space = (step: number) => tokens.px(`--nl-spacing-${step}`);
        const size = (step: number) => tokens.px(`--nl-type-size-${step}`);
        const line = (step: number) =>
            tokens.px(`--nl-type-line-height-${step}`);
        const weight = (name: string) => tokens.raw(`--nl-type-weight-${name}`);
        const font = (px: number, fontWeight: string) =>
            `${fontWeight} ${px}px ${tokens.family}`;
        const colors = {
            canvas: tokens.color("var(--nl-surface-canvas)"),
            sunken: tokens.color("var(--nl-surface-canvas)"),
            overlay: tokens.color("var(--nl-surface-surface)"),
            strong: tokens.color("var(--nl-content-strong)"),
            text: tokens.color("var(--nl-content-default)"),
            subdued: tokens.color("var(--nl-content-subdued)"),
            divider: tokens.color("var(--nl-border-divider)"),
            emptySlot: tokens.color("var(--nl-border-divider)"),
            scrim: tokens.color("var(--nl-surface-media-scrim)"),
            onMedia: tokens.color("var(--nl-content-on-media)"),
            fullCombo: tokens.color("var(--nl-achievement-full-combo)"),
            goal: tokens.color(
                `var(--nl-score-goal-${input.goal === "pianist" ? "pianist-1" : input.goal})`
            ),
            pianist: [1, 2, 3].map((step) =>
                tokens.color(`var(--nl-score-goal-pianist-${step})`)
            ),
        };
        // 난이도 판 글자는 난이도 글자색 그대로 씁니다(화면 서열 카드와 같게)
        const difficultyColor = (difficulty: string) =>
            tokens.color(`var(--nl-difficulty-${difficulty.toLowerCase()})`);
        const hairline = tokens.px("--nl-stroke-default");

        const padding = space(32);
        const gap = space(8);
        const radius = tokens.px("--nl-radius-control");
        const plateRadius = tokens.px("--nl-radius-small");
        // 머리는 page-title 크기와 줄 높이와 굵기(언어별 역할 값)와 content/strong 색을 쓰고, `NosLog`는 헤더 이름과 같은 600을 씁니다.
        const titleSize = tokens.px("--nl-type-page-title-size");
        const titleLine = tokens.px("--nl-type-page-title-line-height");
        const titleFont = font(titleSize, weight("heading"));
        const subtitleFont = font(size(14), weight("regular"));
        const bandFont = font(size(20), weight("bold"));
        const brandFont = font(size(20), weight("semibold"));
        // 메타 줄 자간은 nl-metadata 자간 토큰(--nl-type-tracking-detail)을 읽습니다.
        const metaFont = font(size(12), weight("medium"));
        const metaTracking = `${(parseFloat(tokens.raw("--nl-type-tracking-detail")) || 0) * size(12)}px`;
        const plateFont = metaFont;

        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d", { willReadFrequently: true })!;
        // 자간은 메타 줄에만 적용합니다. 글꼴을 바꿀 때마다 같이 정합니다.
        const setFont = (value: string) => {
            context.font = value;
            context.letterSpacing = value === metaFont ? metaTracking : "0px";
        };
        // 구간 열 폭은 구간 값과 달성 수 중 넓은 글자에 16을 더한 값입니다.
        const achievedCount = (band: TierExportBand) =>
            band.entries.filter((entry) =>
                isTierGoalAchieved(entry.record, input.goal)
            ).length;
        setFont(bandFont);
        const valueWidths = input.bands.map(
            (band) => context.measureText(formatTierValue(band.value)).width
        );
        setFont(metaFont);
        const countWidths = input.showAchievement
            ? input.bands.map(
                  (band) =>
                      context.measureText(
                          input.achievedLabel(
                              achievedCount(band),
                              band.entries.length
                          )
                      ).width
              )
            : [];
        const labelWidth =
            Math.ceil(Math.max(0, ...valueWidths, ...countWidths)) + space(16);
        const gridWidth = TIER_EXPORT_WIDTH - padding * 2 - labelWidth;
        const cell =
            (gridWidth - gap * (TIER_EXPORT_COLUMNS - 1)) / TIER_EXPORT_COLUMNS;
        const nameHeight = input.showNames ? space(4) + line(16) : 0;
        const rowHeight = cell + nameHeight;
        const headerHeight =
            titleLine + (input.subtitle ? space(4) + line(20) : 0);
        const bandHeights = input.bands.map((band) =>
            Math.max(
                line(28) + (input.showAchievement ? line(16) : 0),
                Math.ceil(band.entries.length / TIER_EXPORT_COLUMNS) *
                    rowHeight +
                    (Math.ceil(band.entries.length / TIER_EXPORT_COLUMNS) - 1) *
                        gap
            )
        );
        const footerHeight = space(16) + hairline + space(16) + line(16);
        const height = Math.ceil(
            padding +
                headerHeight +
                space(24) +
                bandHeights.reduce((sum, value) => sum + value, 0) +
                space(24) * Math.max(0, input.bands.length - 1) +
                footerHeight +
                padding
        );
        canvas.width = TIER_EXPORT_WIDTH;
        canvas.height = height;
        context.textBaseline = "top";
        context.fillStyle = colors.canvas;
        context.fillRect(0, 0, canvas.width, canvas.height);

        // 머리의 왼쪽에는 서열표와 조건을, 아래에는 달성 요약을 두고 오른쪽에는 NosLog와 날짜를 둡니다.
        context.fillStyle = colors.strong;
        setFont(titleFont);
        const brandWidth = (() => {
            setFont(brandFont);
            return context.measureText("NosLog").width;
        })();
        setFont(titleFont);
        context.fillText(
            ellipsize(
                context,
                input.title,
                TIER_EXPORT_WIDTH - padding * 2 - brandWidth - space(24)
            ),
            padding,
            padding + (titleLine - titleSize) / 2
        );
        if (input.subtitle) {
            setFont(subtitleFont);
            context.fillStyle = colors.subdued;
            context.fillText(
                input.subtitle,
                padding,
                padding + titleLine + space(4) + (line(20) - size(14)) / 2
            );
        }
        // NosLog는 사이트 글꼴 글자이고 색은 content/default(헤더 이름과 같은 색)입니다.
        context.textAlign = "right";
        context.fillStyle = colors.text;
        setFont(brandFont);
        context.fillText(
            "NosLog",
            TIER_EXPORT_WIDTH - padding,
            padding + (line(28) - size(20)) / 2
        );
        setFont(metaFont);
        context.fillStyle = colors.subdued;
        context.fillText(
            input.date,
            TIER_EXPORT_WIDTH - padding,
            padding + line(28) + space(4)
        );
        context.textAlign = "left";

        const entries = input.bands.flatMap((band) => band.entries);
        const jackets = await loadJackets(entries);
        let y = padding + headerHeight + space(24);
        input.bands.forEach((band, bandIndex) => {
            // 구간 값은 서열 값 그라데이션 색으로 쓰고 그 아래에 달성 수를 씁니다.
            setFont(bandFont);
            context.fillStyle = tokens.color(tierValueColor(band.value));
            context.fillText(
                formatTierValue(band.value),
                padding,
                y + (line(28) - size(20)) / 2
            );
            if (input.showAchievement) {
                setFont(metaFont);
                context.fillStyle = colors.subdued;
                context.fillText(
                    input.achievedLabel(
                        achievedCount(band),
                        band.entries.length
                    ),
                    padding,
                    y + line(28)
                );
            }
            band.entries.forEach((entry, index) => {
                const column = index % TIER_EXPORT_COLUMNS;
                const row = Math.floor(index / TIER_EXPORT_COLUMNS);
                const x = padding + labelWidth + column * (cell + gap);
                const top = y + row * (rowHeight + gap);
                const achieved = isTierGoalAchieved(entry.record, input.goal);
                const record = entry.record;
                const pianist = Boolean(
                    record && isPianist(record.fc_type, record.score)
                );
                const fc = Boolean(
                    record && hasFullComboLamp(record.fc_type) && !pianist
                );

                context.save();
                roundedRect(context, x, top, cell, cell, radius);
                context.clip();
                context.fillStyle = colors.sunken;
                context.fillRect(x, top, cell, cell);
                const image = jackets.get(entry.chart.music.index);
                if (!image) {
                    // 자켓이 없으면 화면(MusicJacket)과 같은 음표 대체 아이콘(icon-large, content/subdued)을 그립니다.
                    const icon = tokens.px("--nl-icon-large");
                    const scale = icon / 24;
                    context.save();
                    context.translate(
                        x + (cell - icon) / 2,
                        top + (cell - icon) / 2
                    );
                    context.scale(scale, scale);
                    context.strokeStyle = colors.subdued;
                    context.lineWidth = 2;
                    context.lineCap = "round";
                    context.lineJoin = "round";
                    context.stroke(new Path2D("M9 18V5l12-2v13"));
                    context.stroke(
                        new Path2D("M9 18a3 3 0 1 1-6 0a3 3 0 1 1 6 0")
                    );
                    context.stroke(
                        new Path2D("M21 16a3 3 0 1 1-6 0a3 3 0 1 1 6 0")
                    );
                    context.restore();
                }
                if (image) {
                    const scale = Math.max(
                        cell / image.naturalWidth,
                        cell / image.naturalHeight
                    );
                    const drawWidth = image.naturalWidth * scale;
                    const drawHeight = image.naturalHeight * scale;
                    context.drawImage(
                        image,
                        x + (cell - drawWidth) / 2,
                        top + (cell - drawHeight) / 2,
                        drawWidth,
                        drawHeight
                    );
                    if (input.showAchievement && !achieved) {
                        try {
                            desaturate(context, x, top, cell);
                        } catch {
                            // 교차 출처 허용이 없는 자켓은 화소를 못 읽으므로 컬러 그대로 둡니다.
                        }
                    }
                }
                context.restore();

                // 자켓 위 띠에는 고른 값(공식 Grd 또는 레이팅)을 씁니다.
                const stripText = input.showAchievement
                    ? input.stripValue(entry)
                    : null;
                if (stripText) {
                    const stripHeight = space(2) * 2 + line(16);
                    context.save();
                    roundedRect(context, x, top, cell, cell, radius);
                    context.clip();
                    context.fillStyle = colors.scrim;
                    context.fillRect(x, top, cell, stripHeight);
                    context.restore();
                    setFont(metaFont);
                    context.fillStyle = colors.onMedia;
                    context.textAlign = "center";
                    context.fillText(
                        stripText,
                        x + cell / 2,
                        top + space(2) + (line(16) - size(12)) / 2
                    );
                    context.textAlign = "left";
                }

                // 오른쪽 아래에 난이도 판을 그립니다.
                setFont(plateFont);
                // 칸이 폰 카드(375 이상)보다 커서 판은 약칭 없이 전체 이름을 씁니다.
                const plateText = `${entry.chart.difficulty} ${entry.chart.level}`;
                const plateWidth =
                    context.measureText(plateText).width + space(4) * 2;
                const plateHeight = line(16) + space(2) * 2;
                const plateX = x + cell - space(8) - plateWidth;
                const plateY = top + cell - space(8) - plateHeight;
                context.fillStyle = colors.overlay;
                roundedRect(
                    context,
                    plateX,
                    plateY,
                    plateWidth,
                    plateHeight,
                    plateRadius
                );
                context.fill();
                context.fillStyle = difficultyColor(entry.chart.difficulty);
                context.fillText(
                    plateText,
                    plateX + space(4),
                    plateY + space(2) + (line(16) - size(12)) / 2
                );

                // 테두리는 달성이면 기준 색(달성에 FC가 겹치면 FC 초록)을 쓰고 그 밖은 빈 칸 선을 씁니다.
                if (input.showAchievement && achieved) {
                    const stroke = tokens.px("--nl-stroke-strong");
                    if (input.goal === "pianist") {
                        const gradient = context.createLinearGradient(
                            x,
                            top,
                            x + cell,
                            top + cell
                        );
                        colors.pianist.forEach((color, step) =>
                            gradient.addColorStop(step / 2, color)
                        );
                        context.strokeStyle = gradient;
                    } else if (fc) {
                        const gradient = context.createLinearGradient(
                            x,
                            top,
                            x + cell,
                            top + cell
                        );
                        gradient.addColorStop(0.25, colors.fullCombo);
                        gradient.addColorStop(0.75, colors.goal);
                        context.strokeStyle = gradient;
                    } else context.strokeStyle = colors.goal;
                    context.lineWidth = stroke;
                    roundedRect(
                        context,
                        x + stroke / 2,
                        top + stroke / 2,
                        cell - stroke,
                        cell - stroke,
                        radius - stroke / 2
                    );
                    context.stroke();
                } else {
                    context.strokeStyle = colors.emptySlot;
                    context.lineWidth = hairline;
                    roundedRect(
                        context,
                        x + hairline / 2,
                        top + hairline / 2,
                        cell - hairline,
                        cell - hairline,
                        radius - hairline / 2
                    );
                    context.stroke();
                }

                if (input.showNames) {
                    setFont(metaFont);
                    context.fillStyle = colors.text;
                    context.fillText(
                        ellipsize(
                            context,
                            entry.chart.music.localizedTitle ??
                                entry.chart.music.title,
                            cell
                        ),
                        x,
                        top + cell + space(4) + (line(16) - size(12)) / 2
                    );
                }
            });
            y +=
                bandHeights[bandIndex] +
                (bandIndex < input.bands.length - 1 ? space(24) : 0);
        });

        // 바닥에는 구분선과 이 서열표 주소를 씁니다.
        y += space(16);
        context.fillStyle = colors.divider;
        context.fillRect(padding, y, TIER_EXPORT_WIDTH - padding * 2, hairline);
        y += hairline + space(16);
        setFont(metaFont);
        context.fillStyle = colors.subdued;
        context.fillText(
            ellipsize(context, input.url, TIER_EXPORT_WIDTH - padding * 2),
            padding,
            y + (line(16) - size(12)) / 2
        );
        return canvas;
    } finally {
        tokens.dispose();
    }
}

export function canvasBlob(
    canvas: HTMLCanvasElement,
    type: "image/jpeg" | "image/png"
) {
    return new Promise<Blob | null>((resolve) =>
        canvas.toBlob(
            resolve,
            type,
            type === "image/jpeg" ? JPEG_QUALITY : undefined
        )
    );
}
