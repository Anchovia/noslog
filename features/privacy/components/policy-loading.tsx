import IntentLink from "@/components/ui/intent-link";
import { LoadingStatus, SkeletonText } from "@/components/ui/skeleton";
import {
    getDeveloperDocs,
    getDeveloperSections,
} from "@/features/partner/content/developer-docs";
import { getPrivacyCopy } from "@/features/privacy/content/privacy-content";
import { getTermsCopy } from "@/features/terms/content/terms-content";
import { localizePath } from "@/lib/i18n/routing";
import { getServerI18n } from "@/lib/i18n/server";

import PolicyBlockSkeleton, {
    type PolicySkeletonBlock,
} from "./policy-skeleton-blocks";
import PrivacyContents from "./privacy-contents";

// 문서 불러오기에서는 제목, 이 페이지의 목차(실제 글자), 날짜 줄, 소제목, 단락 자리만 막대로 보여 줍니다.
export default async function PolicyLoading({
    kind,
}: {
    kind: "privacy" | "terms" | "developer";
}) {
    const { locale, t } = await getServerI18n();
    const copy =
        kind === "privacy"
            ? getPrivacyCopy(locale)
            : kind === "terms"
              ? getTermsCopy(locale)
              : null;
    const docs = copy ? null : getDeveloperDocs(locale);
    const title = copy?.title ?? docs?.title ?? "";
    const contents = copy?.contents ?? docs?.contents ?? "";
    const sections = copy
        ? copy.sections.map(({ id, title }) => ({ id, title }))
        : getDeveloperSections(locale);
    const markdown = docs ? fromMarkdown(docs.body) : [];
    const blocks = copy
        ? copy.sections.map((section) => ({
              id: section.id,
              title: section.title,
              blocks: section.blocks.map(fromCopy),
          }))
        : sections.map((section, index) => ({
              id: section.id,
              title: section.title,
              blocks: markdown[index] ?? [],
          }));
    return (
        <div className="nl-privacy nl-privacy--menu" aria-busy="true">
            <LoadingStatus label={t("common.loading")} />
            <header className="nl-privacy-identity">
                <h1 className="nl-page-title">{title}</h1>
                {copy ? (
                    <p className="nl-privacy-identity__dates">
                        <SkeletonText className="nl-body" width="m" />
                        {kind === "privacy" ? (
                            <IntentLink
                                className="nl-link nl-text-link--underlined nl-privacy-identity__history"
                                href={localizePath("/privacy/history", locale)}
                            >
                                {copy.historyLink}
                            </IntentLink>
                        ) : null}
                    </p>
                ) : null}
            </header>
            <PrivacyContents
                title={contents}
                idPrefix={kind === "developer" ? "developer" : kind}
                sections={sections}
            />
            <div className="nl-privacy-prose nl-body" aria-hidden="true">
                {blocks.map((section) => (
                    <section key={section.id} className="nl-privacy-section">
                        <h2 className="nl-section-title nl-section-heading">
                            {section.title}
                        </h2>
                        {section.blocks.map((block, index) => (
                            <PolicyBlockSkeleton key={index} block={block} />
                        ))}
                    </section>
                ))}
            </div>
        </div>
    );
}

type RealBlock = ReturnType<
    typeof getPrivacyCopy
>["sections"][number]["blocks"][number];

function fromCopy(block: RealBlock): PolicySkeletonBlock {
    switch (block.kind) {
        case "item":
            return {
                kind: "item",
                title: block.title,
                length: block.text.length,
            };
        case "warning":
            return {
                kind: "paragraph",
                length: block.title.length + block.text.length,
            };
        case "list":
            return { kind: "list", items: block.items.map((x) => x.length) };
        case "contact":
            return {
                kind: "contact",
                operatorLabel: block.operatorLabel,
                emailLabel: block.emailLabel,
            };
        case "table":
            return {
                kind: "table",
                head: block.head,
                rows: block.rows.map((row) => row.map((cell) => cell.length)),
            };
        default:
            return { kind: "paragraph", length: block.text.length };
    }
}

// 개발자 문서(마크다운)는 `## ` 소제목 아래 블록을 종류별로 나눕니다(문단, 목록, 표, 코드)
function fromMarkdown(body: string) {
    const parts = body.split(/^## .+$/gm).slice(1);
    return parts.map((part) => {
        const blocks: PolicySkeletonBlock[] = [];
        const fenced = part.split(/^```.*$/gm);
        fenced.forEach((chunk, index) => {
            if (index % 2 === 1) {
                blocks.push({
                    kind: "code",
                    lines: chunk.trim().split("\n").length,
                });
                return;
            }
            for (const group of chunk.split(/\n\s*\n/)) {
                const lines = group
                    .split("\n")
                    .map((line) => line.trim())
                    .filter(Boolean);
                if (!lines.length) continue;
                if (lines[0].startsWith("|")) {
                    const cells = lines
                        .filter((line) => !/^\|[\s:|-]+\|$/.test(line))
                        .map((line) =>
                            line
                                .replace(/^\||\|$/g, "")
                                .split("|")
                                .map((cell) => cell.trim())
                        );
                    blocks.push({
                        kind: "table",
                        head: cells[0],
                        rows: cells
                            .slice(1)
                            .map((row) => row.map((cell) => cell.length)),
                    });
                } else if (/^([-*]|\d+\.) /.test(lines[0])) {
                    blocks.push({
                        kind: "list",
                        items: lines.map((line) => line.length),
                    });
                } else {
                    blocks.push({
                        kind: "paragraph",
                        length: lines.join(" ").length,
                    });
                }
            }
        });
        return blocks;
    });
}
