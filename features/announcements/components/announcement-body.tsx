import type { Element, ElementContent, Root } from "hast";
import { ExternalLink, Link2 } from "lucide-react";
import { Fragment, type ReactNode } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

import AnnouncementCodeBlock from "@/features/announcements/components/announcement-code-block";
import { getAnnouncementMessages } from "@/lib/i18n/announcement-messages";
import type { Locale } from "@/lib/i18n/routing";
import {
    getLocalizedHref,
    isNonLocalizedPath,
    stripLocaleFromPath,
} from "@/lib/i18n/routing";
import { createTranslator } from "@/lib/i18n/translator";

export function announcementLink(
    href: string,
    locale: Locale,
    siteUrl: string
) {
    if (!href || /[\u0000-\u0020\\]/u.test(href)) return null;
    try {
        const url = new URL(href, siteUrl);
        if (url.protocol !== "http:" && url.protocol !== "https:") return null;
        const external = url.origin !== new URL(siteUrl).origin;
        // 같은 사이트의 API, 로그인, OAuth, 관리자 주소는 여는 것만으로 동작을 시작하므로 본문 링크로 걸지 않습니다.
        if (
            !external &&
            isNonLocalizedPath(
                stripLocaleFromPath(decodeURIComponent(url.pathname))
            )
        )
            return null;
        return {
            href: external
                ? url.href
                : href.startsWith("#")
                  ? href
                  : getLocalizedHref(
                        `${url.pathname}${url.search}${url.hash}`,
                        locale
                    ),
            external,
        };
    } catch {
        return null;
    }
}

// 본문 이미지는 우리 공개 이미지 저장소에 공지와 이벤트 글쓰기로 올린 것만 그립니다.
// 다른 사이트 주소, 다른 저장소, 쿼리 붙은 주소는 그리지 않습니다(추적 픽셀과 외부 요청을 막습니다).
// 저장소 호스트는 next.config.mjs의 env가 빌드 때 넣고, 없으면 본문 이미지를 그리지 않습니다.
// 적힌 주소가 정규화한 주소와 다르면(대문자 호스트, :443, /./) 그리지 않습니다. 저장할 때의 파일 머리 검사는 적힌 글자 그대로 주소를 찾기 때문입니다.
const BODY_IMAGE_PATHS = ["/announcements/", "/events/"];
export function announcementImage(src: string) {
    const host = process.env.BLOB_PUBLIC_HOST;
    if (!host) return null;
    try {
        const url = new URL(src);
        return url.href === src &&
            url.protocol === "https:" &&
            url.host === host &&
            !url.search &&
            !url.hash &&
            BODY_IMAGE_PATHS.some((path) => url.pathname.startsWith(path))
            ? url.href
            : null;
    } catch {
        return null;
    }
}

// 주소 끝을 가르는 글자는 lib/blob.ts의 hasInvalidBodyImage가 본문에서 주소를 자르는 글자와 같습니다.
const BODY_IMAGE_URL_END = /[\s)>\]"']/;
// 본문에 그 글자 그대로 적힌 주소인지 봅니다. 이스케이프나 문자 참조로 적은 주소는 파일 머리 검사가 읽지 못하므로 그리지 않습니다.
function isWrittenInBody(content: string, src: string) {
    if (BODY_IMAGE_URL_END.test(src)) return false;
    for (
        let at = content.indexOf(src);
        at !== -1;
        at = content.indexOf(src, at + 1)
    ) {
        const next = content[at + src.length];
        if (next === undefined || BODY_IMAGE_URL_END.test(next)) return true;
    }
    return false;
}

// 라벨 항목은 `**채보 뷰어:** 설명`이나 `**채보 뷰어**: 설명`처럼 굵은 라벨과 `:`로 시작하는 문단이 둘 이상 이어지면
// 라벨 한 줄(dt)과 설명(dd) 목록으로 그립니다. 글 쓰는 방식은 그대로이고, 한 개뿐이면 문단 그대로 둡니다.
function labelParts(node: ElementContent) {
    if (node.type !== "element" || node.tagName !== "p") return null;
    const [first, ...rest] = node.children;
    if (first?.type !== "element" || first.tagName !== "strong") return null;
    const last = first.children.at(-1);
    const next = rest[0];
    const colon = /\s*[:：]\s*$/u;
    let label: ElementContent[];
    let body: ElementContent[];
    if (last?.type === "text" && colon.test(last.value)) {
        // `**라벨:** 설명` 꼴입니다.
        label = [
            ...first.children.slice(0, -1),
            { ...last, value: last.value.replace(colon, "") },
        ];
        body = [...rest];
    } else if (next?.type === "text" && /^\s*[:：]/u.test(next.value)) {
        // `**라벨**: 설명` 꼴입니다.
        label = [...first.children];
        body = [
            { ...next, value: next.value.replace(/^\s*[:：]/u, "") },
            ...rest.slice(1),
        ];
    } else return null;
    const lead = body[0];
    if (lead?.type === "text")
        body[0] = { ...lead, value: lead.value.trimStart() };
    const hasBody = body.some(
        (child) => child.type !== "text" || child.value.trim()
    );
    return hasBody ? { label, body } : null;
}

function rehypeLabelItems() {
    return (tree: Root) => {
        const children: Root["children"] = [];
        let run: { label: ElementContent[]; body: ElementContent[] }[] = [];
        const flush = (pending: Root["children"]) => {
            if (run.length > 1) {
                children.push({
                    type: "element",
                    tagName: "dl",
                    properties: { className: ["nl-announcement-body__items"] },
                    children: run.flatMap(({ label, body }): Element[] => [
                        {
                            type: "element",
                            tagName: "dt",
                            properties: { className: ["nl-component-title"] },
                            children: label,
                        },
                        {
                            type: "element",
                            tagName: "dd",
                            properties: {},
                            children: body,
                        },
                    ]),
                });
            } else children.push(...pending);
            run = [];
        };
        let pending: Root["children"] = [];
        for (const node of tree.children) {
            const parts = node.type === "element" ? labelParts(node) : null;
            if (parts) {
                run.push(parts);
                pending.push(node);
                continue;
            }
            // 문단 사이 줄바꿈 글자는 묶음을 끊지 않습니다.
            if (node.type === "text" && !node.value.trim() && run.length) {
                continue;
            }
            flush(pending);
            pending = [];
            children.push(node);
        }
        flush(pending);
        tree.children = children;
    };
}

type MarkdownNode = {
    type: string;
    value?: string;
    children?: MarkdownNode[];
};

// 인용이나 목록을 수천 겹 겹친 본문은 그리는 중에 스택이 넘쳐 화면이 열리지 않습니다. 이 깊이보다 깊은 가지는 글자만 남깁니다.
const MAX_BODY_DEPTH = 32;
// 가지를 재귀 없이 돕니다. 재귀로 돌면 여기서 먼저 스택이 넘칩니다.
function remarkLimitDepth() {
    return (tree: MarkdownNode) => {
        const pending = [{ node: tree, depth: 0 }];
        for (let entry = pending.pop(); entry; entry = pending.pop()) {
            const { node, depth } = entry;
            if (!node.children) continue;
            if (depth < MAX_BODY_DEPTH) {
                for (const child of node.children)
                    pending.push({ node: child, depth: depth + 1 });
                continue;
            }
            let text = "";
            const rest = [...node.children].reverse();
            for (let next = rest.pop(); next; next = rest.pop()) {
                if (next.value) text += next.value;
                if (next.children) rest.push(...[...next.children].reverse());
            }
            node.children = [{ type: "text", value: text }];
        }
    };
}

function nodeText(node: ReactNode): string {
    if (typeof node === "string" || typeof node === "number") return `${node}`;
    if (Array.isArray(node)) return node.map(nodeText).join("");
    if (node && typeof node === "object" && "props" in node)
        return nodeText((node.props as { children?: ReactNode }).children);
    return "";
}

export default function AnnouncementBody({
    content,
    locale,
    siteUrl,
    externalLabel,
    headingIdPrefix,
}: {
    content: string;
    locale: Locale;
    siteUrl: string;
    externalLabel: string;
    /** 주면 절 제목(h2)에 `${접두}-${순번}` 아이디를 달아서 쪽 목차가 찾아가게 합니다. */
    headingIdPrefix?: string;
}) {
    let headingIndex = 0;
    const t = createTranslator(getAnnouncementMessages(locale));
    const bodyImage = (src: string) => {
        const image = announcementImage(src);
        return image && isWrittenInBody(content, image) ? image : null;
    };
    return (
        <div className="nl-announcement-body nl-body-reading">
            <Markdown
                skipHtml
                // 표와 취소선은 GFM 문법입니다.
                remarkPlugins={[remarkGfm, remarkLimitDepth]}
                rehypePlugins={[rehypeLabelItems]}
                // 허용 목록 밖 요소(제목 h1 등)는 태그만 벗기고 글자는 남깁니다.
                // 백틱으로 감싼 글자가 통째로 사라지던 문제가 있었습니다(v2.9.2 공지).
                unwrapDisallowed
                allowedElements={[
                    "p",
                    "h2",
                    "h3",
                    "ul",
                    "ol",
                    "li",
                    "strong",
                    "em",
                    "del",
                    "blockquote",
                    "hr",
                    "code",
                    "pre",
                    "table",
                    "thead",
                    "tbody",
                    "tr",
                    "th",
                    "td",
                    "a",
                    "img",
                    "dl",
                    "dt",
                    "dd",
                ]}
                urlTransform={(url, key) =>
                    key === "src"
                        ? (bodyImage(url) ?? "")
                        : (announcementLink(url, locale, siteUrl)?.href ?? "")
                }
                components={{
                    h2: ({ children }) => {
                        const id = headingIdPrefix
                            ? `${headingIdPrefix}-${headingIndex++}`
                            : undefined;
                        return (
                            <h2
                                className={
                                    id
                                        ? "nl-section-title nl-section-heading"
                                        : "nl-section-title"
                                }
                                id={id}
                                tabIndex={id ? -1 : undefined}
                            >
                                {children}
                                {id ? (
                                    <a
                                        className="nl-section-heading__anchor"
                                        href={`#${id}`}
                                        aria-label={t("common.sectionLink", {
                                            title: nodeText(children),
                                        })}
                                    >
                                        <Link2 aria-hidden />
                                    </a>
                                ) : null}
                            </h2>
                        );
                    },
                    // 한 줄짜리 `GET /경로` 글은 메서드 배지와 경로로 그립니다.
                    code: ({ children, className }) => {
                        const endpoint =
                            !className && typeof children === "string"
                                ? /^(GET|POST|PUT|PATCH|DELETE) (\S+)$/.exec(
                                      children
                                  )
                                : null;
                        return endpoint ? (
                            <span className="nl-endpoint">
                                <span className="nl-tag">{endpoint[1]}</span>
                                <code>
                                    {endpoint[2]
                                        .split("/")
                                        .map((part, index) => (
                                            <Fragment key={index}>
                                                {index > 0 ? "/" : null}
                                                {index > 0 ? <wbr /> : null}
                                                {part}
                                            </Fragment>
                                        ))}
                                </code>
                            </span>
                        ) : (
                            <code className={className}>{children}</code>
                        );
                    },
                    h3: ({ children }) => (
                        <h3 className="nl-entity-title">{children}</h3>
                    ),
                    pre: ({ children }) => {
                        const code = Array.isArray(children)
                            ? children[0]
                            : children;
                        const props =
                            code && typeof code === "object" && "props" in code
                                ? (code.props as {
                                      className?: string;
                                      children?: unknown;
                                  })
                                : null;
                        const text =
                            typeof props?.children === "string"
                                ? props.children.replace(/\n$/, "")
                                : null;
                        if (text === null) return <pre>{children}</pre>;
                        return (
                            <AnnouncementCodeBlock
                                language={
                                    /language-(\S+)/.exec(
                                        props?.className ?? ""
                                    )?.[1] ?? null
                                }
                                code={text}
                                labels={{
                                    copy: t("common.copy"),
                                    copied: t("common.copied"),
                                    failed: t("common.copyFailed"),
                                }}
                            />
                        );
                    },
                    // 표는 열을 줄이면 뜻이 망가지므로 접지 않고 표만 가로로 밉니다.
                    table: ({ children }) => (
                        <div className="nl-announcement-body__table">
                            <table>{children}</table>
                        </div>
                    ),
                    // 본문 폭, 모서리 6, 원래 비율로 그립니다. 설명([ ] 글)은 화면 읽기용으로만 씁니다.
                    img: ({ src, alt }) => {
                        const image =
                            typeof src === "string" ? bodyImage(src) : null;
                        return image ? (
                            // eslint-disable-next-line @next/next/no-img-element -- 글쓴이가 올린 크기 모르는 이미지라서 저장소 주소 그대로 씁니다
                            <img
                                src={image}
                                alt={alt ?? ""}
                                loading="lazy"
                                decoding="async"
                                className="nl-announcement-body__image"
                            />
                        ) : null;
                    },
                    a: ({ href, children }) => {
                        const link = announcementLink(
                            href ?? "",
                            locale,
                            siteUrl
                        );
                        if (!link) return <>{children}</>;
                        return (
                            <a href={link.href}>
                                {children}
                                {link.external ? (
                                    <>
                                        <ExternalLink aria-hidden />
                                        <span className="sr-only">
                                            {" "}
                                            ({externalLabel})
                                        </span>
                                    </>
                                ) : null}
                            </a>
                        );
                    },
                }}
            >
                {content}
            </Markdown>
        </div>
    );
}
