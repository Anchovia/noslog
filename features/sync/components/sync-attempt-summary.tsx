"use client";

import { useLocale, useTranslations } from "@/components/i18n/locale-provider";
import { StatusMessage } from "@/components/ui/status-message";
import AchievementHex from "@/features/achievements/components/achievement-hex";
import { useAchievementText } from "@/features/achievements/components/use-achievement-text";
import type { SyncAttempt } from "@/features/sync/schemas/sync-status-schema";

export function syncDateLabel(instant: string) {
    const parts = new Intl.DateTimeFormat("en", {
        timeZone: "Asia/Seoul",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
    }).formatToParts(new Date(instant));
    const part = (key: string) =>
        parts.find((value) => value.type === key)?.value ?? "";
    return `${part("year")}-${part("month")}-${part("day")} ${part("hour")}:${part("minute")}`;
}

function SyncMetrics({
    items,
}: {
    items: Array<{ label: string; value: number }>;
}) {
    const locale = useLocale();
    return (
        <dl className="nl-sync-metrics">
            {items.map(({ label, value }) => (
                <div key={label}>
                    <dt className="nl-control nl-muted">{label}</dt>
                    <dd className="nl-metric-value">
                        {value.toLocaleString(locale)}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

/** 새 업적 한 줄은 3개까지 이름을 보여 주고 넘치면 외 N개를 보여 주며 끝에 업적 보기를 붙입니다. */
const NEW_ACHIEVEMENTS_SHOWN = 3;

function SyncNewAchievements({
    items,
}: {
    items: SyncAttempt["newAchievements"];
}) {
    const t = useTranslations();
    const text = useAchievementText();
    if (!items.length) return null;
    const rest = items.length - NEW_ACHIEVEMENTS_SHOWN;
    return (
        <p className="nl-sync-achievements">
            {items.slice(0, NEW_ACHIEVEMENTS_SHOWN).map((item) => (
                <span
                    key={`${item.key}-${item.tier}`}
                    className="nl-sync-achievements__item"
                >
                    <AchievementHex
                        achievementKey={item.key}
                        tier={item.tier}
                        size="inline"
                    />
                    <span className="nl-body-secondary">
                        {text.titled(item.key, item.tier)}
                    </span>
                </span>
            ))}
            {rest > 0 ? (
                <span className="nl-body-secondary nl-muted">
                    {t("achievement.sync.more", { count: rest })}
                </span>
            ) : null}
        </p>
    );
}

export default function SyncAttemptSummary({
    attempt,
    compact = false,
}: {
    attempt: SyncAttempt;
    compact?: boolean;
}) {
    const t = useTranslations();
    const locale = useLocale();
    if (compact)
        return (
            <p className="nl-metadata nl-muted nl-sync-history-facts">
                {/* 숫자는 라벨과 함께 보여 주고 항목 단위로 줄을 바꿉니다. */}
                {[
                    t(
                        attempt.scope === "full"
                            ? "sync.scope.full"
                            : "sync.scope.recent"
                    ),
                    t("sync.historyReceived", {
                        count: attempt.receivedPlays.toLocaleString(locale),
                    }),
                    t("sync.historyNewPlays", {
                        count: attempt.insertedPlays.toLocaleString(locale),
                    }),
                    t("sync.historyChanged", {
                        count: attempt.changedRecords.toLocaleString(locale),
                    }),
                ]
                    .filter(Boolean)
                    .map((part, index) => (
                        <span key={index}>{index ? `· ${part}` : part}</span>
                    ))}
            </p>
        );
    return (
        <>
            <div className="nl-sync-pair">
                <span className="nl-emphasis-label">
                    {t(
                        attempt.scope === "full"
                            ? "sync.scope.full"
                            : "sync.scope.recent"
                    )}
                </span>
            </div>
            <SyncMetrics
                items={[
                    { label: t("sync.received"), value: attempt.receivedPlays },
                    { label: t("sync.newPlays"), value: attempt.insertedPlays },
                    {
                        label: t("sync.changedCharts"),
                        value: attempt.changedRecords,
                    },
                    // 새 업적 칸은 없으면 칸도 두지 않습니다.
                    ...(attempt.newAchievements.length
                        ? [
                              {
                                  label: t("achievement.sync.new"),
                                  value: attempt.newAchievements.length,
                              },
                          ]
                        : []),
                ]}
            />
            <SyncNewAchievements items={attempt.newAchievements} />
            {attempt.status === "partial" ? (
                <StatusMessage severity="info" title={t("sync.excludedTitle")}>
                    <p>
                        {t("sync.notice")}
                        {attempt.excludedCount !== null
                            ? ` ${t("sync.excludedCount", { count: attempt.excludedCount })}`
                            : ""}
                    </p>
                </StatusMessage>
            ) : null}
        </>
    );
}
