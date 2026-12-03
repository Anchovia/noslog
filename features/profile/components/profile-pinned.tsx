"use client";

import { Settings } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import {
    useLocale,
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import MusicJacket from "@/components/music/music-jacket";
import ButtonLink from "@/components/ui/button-link";
import IntentLink from "@/components/ui/intent-link";
import { StatusMessage } from "@/components/ui/status-message";
import { ScoreGrade } from "@/features/music/components/chart-leaderboard";
import { formatProfileContribution } from "@/features/profile/components/profile-play-row";
import type { ProfilePinnedRecords } from "@/features/profile/server/profile-pinned-service";

export default function ProfilePinned({
    pinned,
    isOwner = false,
}: {
    pinned: ProfilePinnedRecords;
    isOwner?: boolean;
}) {
    const t = useTranslations();
    const locale = useLocale();
    const href = useLocalizedHref();
    const mode =
        useSearchParams().get("mode") === "recital" ? "recital" : "basic";
    return (
        <section
            className="nl-profile-section nl-profile-pinned"
            aria-labelledby="profile-pinned-title"
        >
            <div className="nl-heading-row">
                <h2 id="profile-pinned-title" className="nl-section-title">
                    {t("profile.pinned.title")}
                </h2>
                {isOwner ? (
                    <ButtonLink
                        href={`${href("/settings")}?category=profile`}
                        variant="ghost"
                        size="icon-sm"
                        className="nl-heading-row__end"
                        aria-label={t("profile.pinned.settings")}
                    >
                        <Settings className="nl-icon" aria-hidden />
                    </ButtonLink>
                ) : null}
            </div>
            {pinned.items.length ? (
                <ol className="nl-profile-pinned__list">
                    {pinned.items.map((play) => {
                        const musicHref = href(
                            `/music/${play.musicIndex}/${play.difficulty.toLowerCase()}`
                        );
                        const jacket = (
                            <MusicJacket
                                index={play.musicIndex}
                                title={play.title}
                                background={play.background}
                                appearance="foundation"
                                className="nl-profile-pinned__jacket"
                            />
                        );
                        return (
                            <li
                                key={play.id}
                                className="nl-profile-pinned__card"
                            >
                                <span
                                    className="nl-profile-pinned__bg"
                                    aria-hidden
                                >
                                    <MusicJacket
                                        index={play.musicIndex}
                                        title={play.title}
                                        background={play.background}
                                        appearance="foundation"
                                    />
                                </span>
                                <IntentLink
                                    href={musicHref}
                                    className="nl-profile-pinned__jacket-link"
                                    tabIndex={-1}
                                    aria-hidden
                                >
                                    {jacket}
                                </IntentLink>
                                <div className="nl-profile-pinned__text">
                                    <IntentLink
                                        className="nl-profile-pinned__title nl-entity-title"
                                        href={musicHref}
                                        title={play.title}
                                    >
                                        {play.title}
                                    </IntentLink>
                                    <span className="nl-profile-pinned__meta nl-metadata">
                                        <span
                                            className={`nl-level--${play.difficulty.toLowerCase()}`}
                                        >
                                            {play.difficulty.toUpperCase()}{" "}
                                            {play.level}
                                        </span>
                                        <span aria-hidden>·</span>
                                        <span>
                                            {play.score.toLocaleString(locale)}
                                        </span>
                                        <span className="nl-profile-play-row__grade">
                                            <ScoreGrade
                                                rank={play.rank}
                                                size={16}
                                            />
                                            {play.fullCombo ? (
                                                <span className="nl-full-combo nl-tag-label">
                                                    {t(
                                                        "profile.fullComboShort"
                                                    )}
                                                </span>
                                            ) : null}
                                        </span>
                                    </span>
                                    {play.grades[mode] !== null ? (
                                        <span className="nl-profile-pinned__grd">
                                            <span className="nl-metric-display">
                                                {formatProfileContribution(
                                                    play.grades[mode]!,
                                                    locale
                                                )}
                                            </span>
                                            <span className="nl-metadata">
                                                Grd
                                            </span>
                                        </span>
                                    ) : null}
                                    {play.comment ? (
                                        <PinnedComment
                                            text={play.comment}
                                            more={t("profile.more")}
                                            less={t("profile.pinned.less")}
                                        />
                                    ) : null}
                                </div>
                                <IntentLink
                                    href={musicHref}
                                    className="nl-profile-pinned__link"
                                    tabIndex={-1}
                                    aria-hidden
                                />
                            </li>
                        );
                    })}
                </ol>
            ) : (
                <StatusMessage title={t("profile.pinned.empty")} />
            )}
        </section>
    );
}

function PinnedComment({
    text,
    more,
    less,
}: {
    text: string;
    more: string;
    less: string;
}) {
    const paragraph = useRef<HTMLParagraphElement>(null);
    const probe = useRef<HTMLParagraphElement>(null);
    const [expanded, setExpanded] = useState(false);
    const [shown, setShown] = useState<number | null>(null);
    const [width, setWidth] = useState(0);
    useEffect(() => {
        const element = paragraph.current;
        if (!element) return;
        const observer = new ResizeObserver(() =>
            setWidth(element.clientWidth)
        );
        observer.observe(element);
        return () => observer.disconnect();
    }, []);
    useLayoutEffect(() => {
        const element = probe.current;
        if (!element || width === 0) return;
        const lineHeight = parseFloat(getComputedStyle(element).lineHeight);
        const fits = (candidate: string, suffix: boolean) => {
            element.textContent = suffix ? candidate : `“${candidate}”`;
            if (suffix) {
                element.prepend("“");
                element.append("… ");
                const link = document.createElement("span");
                link.textContent = more;
                element.append(link);
            }
            return element.scrollHeight <= lineHeight * 2 + 1;
        };
        if (fits(text, false)) {
            setShown(null);
            return;
        }
        let low = 0;
        let high = text.length;
        while (low < high) {
            const middle = Math.ceil((low + high) / 2);
            if (fits(text.slice(0, middle).trimEnd(), true)) low = middle;
            else high = middle - 1;
        }
        setShown(low);
    }, [text, more, width]);
    const collapsed = shown !== null && !expanded;
    return (
        <>
            <p
                ref={paragraph}
                className="nl-profile-pinned__comment nl-control"
            >
                {collapsed ? (
                    <>“{text.slice(0, shown).trimEnd()}… </>
                ) : (
                    <>“{text}” </>
                )}
                {shown !== null ? (
                    <button
                        type="button"
                        className="nl-profile-pinned__toggle"
                        aria-expanded={expanded}
                        onClick={() => setExpanded((value) => !value)}
                    >
                        {expanded ? less : more}
                    </button>
                ) : null}
            </p>
            <p
                ref={probe}
                className="nl-profile-pinned__comment nl-profile-pinned__probe nl-control"
                aria-hidden
            />
        </>
    );
}
