"use client";

import { useTranslations } from "@/components/i18n/locale-provider";
import type { CommunityData } from "@/features/music/schemas/community-schema";

const BIN_COUNT = 13;
const tenth = (value: number) => Math.round(value * 10) / 10;

export default function TierVoteDistribution({
    scope,
    center,
}: {
    scope: CommunityData["scopes"][number];
    center: number;
}) {
    const t = useTranslations();
    const first = tenth(center - 0.5);
    const bins = Array.from({ length: BIN_COUNT }, (_, index) =>
        tenth(first + index / 10)
    );
    const counts = bins.map(
        (value) =>
            scope.distribution.find(
                (entry) => Math.abs(entry.value - value) < 1e-6
            )?.count ?? 0
    );
    const top = Math.max(2, Math.ceil(Math.max(...counts) / 2) * 2);
    const own =
        scope.ownVote === null ? -1 : bins.indexOf(tenth(scope.ownVote));
    const name =
        scope.mode === "basic"
            ? `Basic ${t(`community.goal.${scope.goal}`)}`
            : "Recital";
    const label = t("community.distribution", { scope: name });
    return (
        <section className="nl-tier-distribution" aria-label={label}>
            <div className="nl-heading-row">
                <h3 className="nl-component-title">{t("community.votes")}</h3>
                {scope.average !== null ? (
                    <span className="nl-metadata nl-muted nl-heading-row__end">
                        {t("community.mean")} {scope.average.toFixed(2)} ·{" "}
                        {t("music.info.players", { count: scope.count })}
                    </span>
                ) : null}
            </div>
            <div className="nl-tier-bars" role="img" aria-label={label}>
                <div className="nl-tier-bars__plot">
                    <div className="nl-tier-bars__area">
                        {[0, 0.5, 1].map((step) => (
                            <span
                                key={step}
                                className="nl-tier-bars__grid"
                                style={{ bottom: `${step * 100}%` }}
                            >
                                <span className="nl-metadata nl-muted">
                                    {Math.round(top * step)}
                                </span>
                            </span>
                        ))}
                        <ol className="nl-tier-bars__bars">
                            {bins.map((value, index) => (
                                <li key={value}>
                                    <span
                                        className="nl-tier-bars__bar"
                                        data-own={index === own || undefined}
                                        style={{
                                            height: `${(counts[index] / top) * 100}%`,
                                        }}
                                    />
                                </li>
                            ))}
                        </ol>
                        {own >= 0 ? (
                            <div
                                className="nl-tier-bars__mine"
                                style={{
                                    left: `${((own + 0.5) / BIN_COUNT) * 100}%`,
                                    bottom: `${(counts[own] / top) * 100}%`,
                                }}
                            >
                                <div className="nl-tier-bars__bubble nl-metadata">
                                    <span className="nl-muted">
                                        {t("community.myVote")}
                                    </span>
                                    <span>
                                        <strong className="nl-entity-title nl-entity-title--numeric">
                                            {bins[own].toFixed(1)}
                                        </strong>{" "}
                                        <span className="nl-muted">
                                            ·{" "}
                                            {t("music.info.players", {
                                                count: counts[own],
                                            })}
                                        </span>
                                    </span>
                                </div>
                            </div>
                        ) : null}
                    </div>
                </div>
                <ol className="nl-tier-bars__values nl-metadata">
                    {bins.map((value, index) => (
                        <li
                            key={value}
                            data-tone={
                                index === own
                                    ? "own"
                                    : value === tenth(center)
                                      ? "official"
                                      : undefined
                            }
                        >
                            {value.toFixed(1)}
                        </li>
                    ))}
                </ol>
            </div>
        </section>
    );
}
