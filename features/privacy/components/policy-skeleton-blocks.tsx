"use client";

import { useLocale } from "@/components/i18n/locale-provider";
import { SkeletonText } from "@/components/ui/skeleton";
import useMediaQuery from "@/lib/hooks/use-media-query";

/** 문서 본문 블록 스켈레톤입니다. 블록 종류, 표 행 수, 소제목은 실제와 같고 줄 수만 글자 수와 폭으로 어림합니다(근사) */
export type PolicySkeletonBlock =
    | { kind: "paragraph"; length: number }
    | { kind: "item"; title: string; length: number }
    | { kind: "list"; items: number[] }
    | { kind: "contact"; operatorLabel: string; emailLabel: string }
    | { kind: "table"; head: string[]; rows: number[][] }
    | { kind: "code"; lines: number };

// 한 줄에 들어가는 글자 수를 어림합니다. 폰(342 안팎)과 읽기 폭을 기준으로 하고, 한글과 일본어는 글자 폭이 두 배라 절반으로 봅니다.
const CHARS_PER_LINE = { phone: 44, wide: 90 };

function useCharsPerLine() {
    const wide = useMediaQuery("(min-width: 672px)");
    const full = useLocale() === "en";
    const base = wide ? CHARS_PER_LINE.wide : CHARS_PER_LINE.phone;
    return full ? base : Math.floor(base / 2);
}

function Bars({ length, perLine }: { length: number; perLine: number }) {
    const lines = Math.max(1, Math.ceil(length / perLine));
    return (
        <>
            {Array.from({ length: lines }, (_, index) => (
                <SkeletonText
                    key={index}
                    className="nl-body"
                    width={index === lines - 1 && lines > 1 ? "m" : "full"}
                />
            ))}
        </>
    );
}

export default function PolicyBlockSkeleton({
    block,
}: {
    block: PolicySkeletonBlock;
}) {
    const perLine = useCharsPerLine();
    switch (block.kind) {
        case "item":
            return (
                <div className="nl-privacy-item">
                    <h3 className="nl-component-title">{block.title}</h3>
                    <p>
                        <Bars length={block.length} perLine={perLine} />
                    </p>
                </div>
            );
        case "list":
            return (
                <ul className="nl-privacy-list">
                    {block.items.map((length, index) => (
                        <li key={index}>
                            <Bars length={length} perLine={perLine} />
                        </li>
                    ))}
                </ul>
            );
        case "contact":
            return (
                <dl className="nl-privacy-contact">
                    <dt className="nl-body-secondary">{block.operatorLabel}</dt>
                    <dd>
                        <SkeletonText className="nl-body" width="m" />
                    </dd>
                    <dt className="nl-body-secondary">{block.emailLabel}</dt>
                    <dd>
                        <SkeletonText className="nl-body" width="m" />
                    </dd>
                </dl>
            );
        case "table":
            return (
                <div className="nl-privacy-table">
                    <table>
                        <thead>
                            <tr>
                                {block.head.map((cell) => (
                                    <th key={cell} scope="col">
                                        {cell}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {block.rows.map((row, index) => (
                                <tr key={index}>
                                    {row.map((length, cell) => (
                                        <td key={cell}>
                                            <Bars
                                                length={length}
                                                perLine={Math.max(
                                                    8,
                                                    Math.floor(
                                                        perLine / row.length
                                                    )
                                                )}
                                            />
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            );
        case "code":
            return (
                <div>
                    {Array.from({ length: block.lines }, (_, index) => (
                        <SkeletonText
                            key={index}
                            className="nl-body"
                            width="l"
                        />
                    ))}
                </div>
            );
        default:
            return (
                <p>
                    <Bars length={block.length} perLine={perLine} />
                </p>
            );
    }
}
