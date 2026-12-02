"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

import {
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import MusicJacket from "@/components/music/music-jacket";
import IntentLink from "@/components/ui/intent-link";

const PAGE_SIZE = 20;

export type BingoSheetItem = {
    id: number;
    title: string;
    musicIndex: string;
    background: string | null;
};

export default function BingoSheetBox({
    items,
    currentId,
}: {
    items: BingoSheetItem[];
    currentId: number;
}) {
    const t = useTranslations();
    const href = useLocalizedHref();
    const [page, setPage] = useState(() =>
        Math.max(
            0,
            Math.floor(
                items.findIndex((item) => item.id === currentId) / PAGE_SIZE
            )
        )
    );
    const from = page * PAGE_SIZE;
    const shown = items.slice(from, from + PAGE_SIZE);
    const last = page >= Math.ceil(items.length / PAGE_SIZE) - 1;
    return (
        <section className="nl-bingo-sheet" aria-label={t("bingo.sheetLabel")}>
            <ul className="nl-bingo-sheet__grid">
                {shown.map((item) => (
                    <li key={item.id}>
                        <IntentLink
                            href={href(`/bingo/${item.id}`)}
                            aria-current={
                                item.id === currentId ? "page" : undefined
                            }
                            aria-label={item.title}
                            className="nl-bingo-sheet__item"
                        >
                            <MusicJacket
                                appearance="foundation"
                                index={item.musicIndex}
                                background={item.background}
                                title={item.title}
                                fallback={<span />}
                            />
                        </IntentLink>
                    </li>
                ))}
            </ul>
            <div className="nl-bingo-sheet__foot nl-metadata nl-muted">
                <span>
                    {t("bingo.sheetRange", {
                        total: items.length,
                        from: from + 1,
                        to: from + shown.length,
                    })}
                </span>
                <span className="nl-bingo-sheet__pager">
                    {page > 0 ? (
                        <button
                            type="button"
                            className="nl-link nl-control"
                            onClick={() => setPage(page - 1)}
                        >
                            <ChevronLeft aria-hidden />
                            {t("bingo.sheetPrev", { count: PAGE_SIZE })}
                        </button>
                    ) : null}
                    {last ? null : (
                        <button
                            type="button"
                            className="nl-link nl-control"
                            onClick={() => setPage(page + 1)}
                        >
                            {t("bingo.sheetNext", { count: PAGE_SIZE })}
                            <ChevronRight aria-hidden />
                        </button>
                    )}
                </span>
            </div>
        </section>
    );
}
