import type { Locale } from "./routing";

// 공지 본문과 서열 이미지 설명이 쓰는 문구입니다. 편집기 화면이 전체 카탈로그를 받지 않게 따로 둡니다.
// 언어별 전체 카탈로그는 이 값을 펼쳐 씁니다.
export const koAnnouncementMessages = {
    "common.sectionLink": "{title} 절 링크",
    "common.copy": "복사",
    "common.copyFailed": "복사하지 못했습니다. 다시 눌러 주세요.",
    "common.copied": "복사됨",
    "announcements.tierRebalance.imageAlt":
        "서열표 전체 재배치: {date} · 총 {total}개 배치 · 값 변경 {changed}건 · 신규 {added}건 · 값 유지 {retained}건 · 서열표마다 {charts}개 채보 · {bands}개 구간 · 0.1 단위 · {rows}",
    "announcements.tierRebalance.rowAlt":
        "{label}: 값 변경 {changed}건, 신규 {added}건, 구간별 최대 채보 수 {before} → {after}",
    "announcements.tierChange.imageAlt":
        "서열 변경: {title} · {date} · {changes}",
} as const;

export const jaAnnouncementMessages = {
    "common.sectionLink": "{title}へのリンク",
    "common.copy": "コピー",
    "common.copyFailed": "コピーできませんでした。もう一度お試しください。",
    "common.copied": "コピーしました",
    "announcements.tierRebalance.imageAlt":
        "難易度表の全体再配置: {date} · 計{total}件の配置 · 変更{changed}件 · 新規{added}件 · 維持{retained}件 · 各表{charts}譜面 · {bands}区分 · 0.1刻み · {rows}",
    "announcements.tierRebalance.rowAlt":
        "{label}: 変更{changed}件、新規{added}件、区分内の最大譜面数 {before} → {after}",
    "announcements.tierChange.imageAlt":
        "難易度表変更: {title} · {date} · {changes}",
} as const;

export const enAnnouncementMessages = {
    "common.sectionLink": "Link to {title}",
    "common.copy": "Copy",
    "common.copyFailed": "Couldn't copy. Try again.",
    "common.copied": "Copied",
    "announcements.tierRebalance.imageAlt":
        "Full tier rebalance: {date} · {total} placements · {changed} changed · {added} added · {retained} retained · {charts} charts per tier · {bands} bands · 0.1 increments · {rows}",
    "announcements.tierRebalance.rowAlt":
        "{label}: {changed} changed, {added} added, maximum charts per band {before} → {after}",
    "announcements.tierChange.imageAlt":
        "Tier changes: {title} · {date} · {changes}",
} as const;

const messagesByLocale = {
    ko: koAnnouncementMessages,
    ja: jaAnnouncementMessages,
    en: enAnnouncementMessages,
};

export function getAnnouncementMessages(locale: Locale) {
    return messagesByLocale[locale];
}
