import type { Element, ElementContent, Root } from "hast";
import { ExternalLink, Link2 } from "lucide-react";
import { Fragment, type ReactNode } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

import AnnouncementCodeBlock from "@/features/announcements/components/announcement-code-block";
import { createTranslator, getMessages } from "@/lib/i18n/messages";
import type { Locale } from "@/lib/i18n/routing";
import { getLocalizedHref } from "@/lib/i18n/routing";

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

// 본문 이미지(2026-09-18) — 우리 공개 이미지 저장소에 공지 · 이벤트 글쓰기로 올린 것만 그린다.
// 다른 사이트 주소 · 다른 저장소 · 쿼리 붙은 주소는 그리지 않는다(추적 픽셀 · 외부 요청 차단).
// 저장소 호스트는 next.config.mjs 의 env 가 빌드 때 넣고, 없으면 본문 이미지를 그리지 않는다
const BODY_IMAGE_PATHS = ["/announcements/", "/events/"];
export function announcementImage(src: string) {
    const host = process.env.BLOB_PUBLIC_HOST;
    if (!host) return null;
    try {
        const url = new URL(src);
        return url.protocol === "https:" &&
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

// 라벨 항목(2026-09-26 L2) — 「**채보 뷰어:** 설명」 · 「**채보 뷰어**: 설명」 처럼 굵은 라벨 + 「:」 로 시작하는 문단이 둘 이상 이어지면
// 라벨 한 줄(dt) + 설명(dd) 목록으로 그린다. 글 쓰는 방식은 그대로, 한 개뿐이면 문단 그대로 둔다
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
        // 「**라벨:** 설명」
        label = [
            ...first.children.slice(0, -1),
            { ...last, value: last.value.replace(colon, "") },
        ];
        body = [...rest];
    } else if (next?.type === "text" && /^\s*[:：]/u.test(next.value)) {
        // 「**라벨**: 설명」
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
            // 문단 사이 줄바꿈 글자는 묶음을 끊지 않는다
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
    /** 주면 절 제목(h2)에 `${접두}-${순번}` 아이디를 달아 쪽 목차가 찾아가게 한다 */
    headingIdPrefix?: string;
}) {
    let headingIndex = 0;
    const t = createTranslator(getMessages(locale));
    return (
        <div className="nl-announcement-body nl-body-reading">
            <Markdown
                skipHtml
                // 표 · 취소선은 GFM 문법(2026-09-23 T-c)
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[rehypeLabelItems]}
                // 허용 목록 밖 요소(제목 h1 등)는 태그만 벗기고 글자는 남긴다 —
                // 백틱으로 감싼 글자가 통째로 사라지던 문제(v2.9.2 공지, 2026-09-18)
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
                        ? (announcementImage(url) ?? "")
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
                    // 한 줄짜리 `GET /경로` 글은 메서드 배지 + 경로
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
                    // 표는 열을 줄이면 뜻이 망가지므로 접지 않고 표만 가로로 민다(TB1, 2026-09-23)
                    table: ({ children }) => (
                        <div className="nl-announcement-body__table">
                            <table>{children}</table>
                        </div>
                    ),
                    // 본문 폭 · 모서리 6 · 원래 비율. 설명([ ] 글)은 화면 읽기용으로만
                    img: ({ src, alt }) => {
                        const image =
                            typeof src === "string"
                                ? announcementImage(src)
                                : null;
                        return image ? (
                            // eslint-disable-next-line @next/next/no-img-element -- 글쓴이가 올린 크기 모르는 이미지 · 저장소 주소 그대로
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
