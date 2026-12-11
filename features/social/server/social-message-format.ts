import type { SocialContent } from "@/features/social/types/social-content";
import { type Locale, localizePath } from "@/lib/i18n/routing";

// Discord 공식 한도는 제목 256, 설명 4096, 임베드 전체 글자 합 6000, content 2000입니다.
const DISCORD_TITLE_MAX = 256;
const DISCORD_DESCRIPTION_MAX = 1800;
// X는 글자마다 가중치를 두어 280을 셉니다. 라틴 문자 등은 1, 한글, 한자, 가나 등은 2, 링크는 길이와 상관없이 23입니다.
const X_POST_MAX = 280;
const X_LINK_LENGTH = 23;

export interface DiscordEmbed {
    title: string;
    url: string;
    description?: string;
    image?: { url: string };
}

export interface DiscordMessageBody {
    content?: string;
    embeds?: DiscordEmbed[];
    allowed_mentions: { parse: [] };
}

export interface XPostDraft {
    text: string;
    imageUrl: string | null;
}

function truncate(value: string, max: number) {
    const chars = Array.from(value);
    return chars.length <= max
        ? value
        : `${chars
              .slice(0, max - 1)
              .join("")
              .trimEnd()}…`;
}

function xCharWeight(codePoint: number) {
    const light =
        codePoint <= 4351 ||
        (codePoint >= 8192 && codePoint <= 8205) ||
        (codePoint >= 8208 && codePoint <= 8223) ||
        (codePoint >= 8242 && codePoint <= 8247);
    return light ? 1 : 2;
}

/** X 가중치 기준 길이입니다. */
export function xWeightedLength(value: string) {
    let total = 0;
    for (const char of value) total += xCharWeight(char.codePointAt(0)!);
    return total;
}

function truncateForX(value: string, maxWeight: number) {
    if (xWeightedLength(value) <= maxWeight) return value;
    // 줄임표(U+2026, 8230)는 가중치 1입니다.
    let total = 1;
    let kept = "";
    for (const char of value) {
        const weight = xCharWeight(char.codePointAt(0)!);
        if (total + weight > maxWeight) break;
        kept += char;
        total += weight;
    }
    return `${kept.trimEnd()}…`;
}

/** 공지와 이벤트 본문(마크다운)을 글자만 남깁니다. 이미지는 빼고 링크는 글자만 둡니다. */
export function markdownToPlainText(markdown: string) {
    return markdown
        .replace(/```[\s\S]*?```/g, " ")
        .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
        .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/^\s{0,3}#{1,6}\s+/gm, "")
        .replace(/^\s*>\s?/gm, "")
        .replace(/(\*\*|__|~~|`)/g, "")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

function pageUrl(base: string, content: SocialContent, locale: Locale) {
    const path =
        content.kind === "announcement"
            ? `/announcements/${content.slug}`
            : content.kind === "event"
              ? `/events/${content.id}`
              : "/";
    return `${base.replace(/\/$/, "")}${localizePath(path, locale)}`;
}

/** 한국어 전문으로 쓰는 제목, 본문, 배너입니다. 공식 X 새 글에는 없습니다. */
function koreanView(content: SocialContent) {
    if (content.kind === "announcement") {
        return {
            title: content.ko.title,
            body: content.ko.content,
            bannerUrl: content.ko.bannerUrl,
        };
    }
    if (content.kind === "event") {
        return {
            title: content.title,
            body: content.content,
            bannerUrl: content.bannerUrl,
        };
    }
    return null;
}

/** 디스코드 메시지 본문입니다. 공지는 한국어 임베드(제목, 본문, 그림) 뒤에 일본어와 영어 제목 임베드를 붙입니다. */
export function buildDiscordMessage(
    content: SocialContent,
    base: string
): DiscordMessageBody {
    const allowed_mentions = { parse: [] as [] };
    const view = koreanView(content);
    if (content.kind === "official_x" || !view) {
        return {
            content: content.kind === "official_x" ? content.url : "",
            allowed_mentions,
        };
    }
    const description = truncate(
        markdownToPlainText(view.body),
        DISCORD_DESCRIPTION_MAX
    );
    const main: DiscordEmbed = {
        title: truncate(view.title, DISCORD_TITLE_MAX),
        url: pageUrl(base, content, "ko"),
        ...(description ? { description } : {}),
        ...(view.bannerUrl ? { image: { url: view.bannerUrl } } : {}),
    };
    if (content.kind === "event") {
        return { embeds: [main], allowed_mentions };
    }
    return {
        embeds: [
            main,
            {
                title: truncate(content.ja.title, DISCORD_TITLE_MAX),
                url: pageUrl(base, content, "ja"),
            },
            {
                title: truncate(content.en.title, DISCORD_TITLE_MAX),
                url: pageUrl(base, content, "en"),
            },
        ],
        allowed_mentions,
    };
}

/** X 글(한국어 한 글)입니다. 제목과 링크를 쓰고 배너가 있으면 이미지 한 장을 붙입니다. 공식 X 새 글은 글을 쓰지 않고 리포스트하므로 만들지 않습니다. */
export function buildXPost(content: SocialContent, base: string): XPostDraft {
    const view = koreanView(content);
    if (!view) throw new Error("social content has no x post");
    // 줄바꿈이 1이고 링크가 23입니다.
    const room = X_POST_MAX - X_LINK_LENGTH - 1;
    return {
        text: `${truncateForX(view.title.replace(/\s+/g, " ").trim(), room)}\n${pageUrl(base, content, "ko")}`,
        imageUrl: view.bannerUrl,
    };
}
