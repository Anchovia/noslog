// 서버 서비스, 카드 부품, 테스트가 함께 쓰는 상수와 순수 함수입니다.

export const OFFICIAL_X_USERNAME = "NOSTALGIA_573";
export const OFFICIAL_X_URL = `https://x.com/${OFFICIAL_X_USERNAME}`;

export type OfficialXPostLink = {
    /** 게시 글 본문에 나온 그대로의 t.co URL 입니다. */
    url: string;
    expandedUrl: string;
    displayUrl: string;
    /** 링크가 게시 글에 붙은 미디어만 가리킬 때 켭니다. */
    isMedia: boolean;
};

type OfficialXPostImage = {
    url: string;
    width: number;
    height: number;
    alt: string | null;
};

export type OfficialXPostTranslations = { ko: string; en: string };

export type OfficialXPostContent = {
    id: string;
    url: string;
    text: string;
    createdAt: string;
    author: { name: string; username: string; avatarUrl: string | null };
    image: OfficialXPostImage | null;
    links: OfficialXPostLink[];
    /** `text`의 기계 번역입니다. 없으면 null 이고, 링크는 t.co 형태를 유지합니다. */
    translations: OfficialXPostTranslations | null;
};

/**
 * 모든 t.co URL을 알아볼 수 없는 자리표시자로 바꿔 번역기가
 * 고쳐 쓰지 못하게 하고, URL을 되돌릴 역방향 대응표를 함께 돌려줍니다.
 */
export function maskOfficialXPostLinks(
    text: string,
    links: OfficialXPostLink[]
) {
    let masked = text;
    const placeholders: [string, string][] = [];
    links.forEach((link, index) => {
        if (!masked.includes(link.url)) return;
        const placeholder = `[[LINK_${index + 1}]]`;
        placeholders.push([placeholder, link.url]);
        masked = masked.split(link.url).join(placeholder);
    });
    const restore = (value: string) =>
        placeholders.reduce(
            (result, [placeholder, url]) => result.split(placeholder).join(url),
            value
        );
    return { masked, restore };
}

type OfficialXPostSegment =
    | { type: "text"; value: string }
    | { type: "link"; href: string; label: string };

/**
 * 게시 글 본문을 일반 글과 링크로 나눕니다. 모든 t.co URL은
 * 펼친 목적지를 가리키는 읽기 좋은 표시 꼴로 바꾸고,
 * X가 첨부 사진 때문에 끝에 붙이는 링크는 카드가
 * 사진을 직접 보여 주므로 뺍니다.
 */
export function buildOfficialXPostSegments(
    text: string,
    links: OfficialXPostLink[]
): OfficialXPostSegment[] {
    const segments: OfficialXPostSegment[] = [];
    const pushText = (value: string) => {
        if (value) segments.push({ type: "text", value });
    };
    let rest = text;
    const ordered = [...links].sort(
        (a, b) => text.indexOf(a.url) - text.indexOf(b.url)
    );
    for (const link of ordered) {
        const at = rest.indexOf(link.url);
        if (at < 0) continue;
        pushText(rest.slice(0, at));
        if (!link.isMedia) {
            segments.push({
                type: "link",
                href: link.expandedUrl,
                label: link.displayUrl,
            });
        }
        rest = rest.slice(at + link.url.length);
    }
    pushText(rest);
    // X가 지운 미디어 링크 둘레에 남기는 공백을 다듬습니다.
    const last = segments.at(-1);
    if (last?.type === "text") {
        last.value = last.value.replace(/\s+$/, "");
        if (!last.value) segments.pop();
    }
    return segments;
}
