"use client";

import { useTranslations } from "@/components/i18n/locale-provider";
import { SkeletonText } from "@/components/ui/skeleton";
import { PATTERN_AXES } from "@/features/music/schemas/community-schema";
import type { ProfilePatternSkill } from "@/features/profile/schemas/profile-pattern-schema";

const RADIUS = 80;
const CENTER = { x: 192, y: 120 };
const RINGS = [1, 2 / 3, 1 / 3];

function point(index: number, ratio: number) {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / 5;
    return {
        x: CENTER.x + Math.cos(angle) * RADIUS * ratio,
        y: CENTER.y + Math.sin(angle) * RADIUS * ratio,
    };
}

function polygon(ratios: (number | null)[]) {
    return ratios
        .map((ratio, index) => {
            const { x, y } = point(index, (ratio ?? 0) / 100);
            return `${x},${y}`;
        })
        .join(" ");
}

export default function ProfilePatternSkillBox({
    skill,
}: {
    skill: ProfilePatternSkill;
}) {
    const t = useTranslations();
    return (
        <section
            className="nl-profile-section nl-profile-pattern"
            aria-labelledby="profile-pattern-title"
        >
            <div className="nl-profile-pattern__head">
                <h2 id="profile-pattern-title" className="nl-section-title">
                    {t("profile.pattern.title")}
                </h2>
                <p className="nl-profile-pattern__legend nl-metadata">
                    <span data-kind="mine">{t("profile.pattern.mine")}</span>
                    <span data-kind="peers">{t("profile.pattern.peers")}</span>
                </p>
            </div>
            <div className="nl-profile-pattern__body">
                <svg
                    className="nl-profile-pattern__radar"
                    viewBox="48 0 288 240"
                    role="img"
                    aria-label={t("profile.pattern.title")}
                >
                    {RINGS.map((ratio) => (
                        <polygon
                            key={ratio}
                            points={polygon(skill.axes.map(() => ratio * 100))}
                            data-part="ring"
                        />
                    ))}
                    {skill.axes.map((axis, index) => {
                        const end = point(index, 1);
                        const label = point(index, 1.28);
                        return (
                            <g key={axis.key}>
                                <line
                                    x1={CENTER.x}
                                    y1={CENTER.y}
                                    x2={end.x}
                                    y2={end.y}
                                    data-part="spoke"
                                />
                                <text
                                    x={label.x}
                                    y={label.y}
                                    textAnchor="middle"
                                    dominantBaseline="middle"
                                >
                                    {t(`pattern.axis.${axis.key}`)}
                                </text>
                            </g>
                        );
                    })}
                    <g className="nl-chart-radar">
                        <polygon
                            points={polygon(
                                skill.axes.map((axis) => axis.mine)
                            )}
                            data-part="mine"
                        />
                        <polygon
                            points={polygon(
                                skill.axes.map((axis) => axis.peers)
                            )}
                            data-part="peers"
                        />
                    </g>
                </svg>
                <dl className="nl-profile-pattern__rows">
                    {skill.axes.map((axis) => (
                        <div key={axis.key} className="nl-profile-pattern__row">
                            <dt className="nl-control">
                                {t(`pattern.axis.${axis.key}`)}
                            </dt>
                            <dd className="nl-profile-pattern__track">
                                {axis.mine !== null ? (
                                    <span
                                        className="nl-chart-reveal nl-chart-bar"
                                        data-part="fill"
                                        style={{ width: `${axis.mine}%` }}
                                    />
                                ) : null}
                                {axis.peers !== null ? (
                                    <span
                                        data-part="tick"
                                        style={{ left: `${axis.peers}%` }}
                                    />
                                ) : null}
                            </dd>
                            <dd className="nl-metric-value">
                                {axis.mine ?? "—"}
                            </dd>
                            <dd className="nl-metadata nl-muted">
                                {axis.topPercent !== null
                                    ? t("profile.pattern.top", {
                                          percent: axis.topPercent,
                                      })
                                    : ""}
                            </dd>
                        </div>
                    ))}
                </dl>
            </div>
        </section>
    );
}

/** 패턴 구역 스켈레톤은 제목, 범례, 레이더 틀(고리, 축, 축 이름)을 그립니다. 축 이름은 실제 글자를 쓰고 값과 막대 자리만 스켈레톤입니다. */
export function ProfilePatternSkillSkeleton() {
    const t = useTranslations();
    return (
        <section
            className="nl-profile-section nl-profile-pattern"
            aria-hidden="true"
        >
            <div className="nl-profile-pattern__head">
                <h2 className="nl-section-title">
                    {t("profile.pattern.title")}
                </h2>
                <p className="nl-profile-pattern__legend nl-metadata">
                    <span data-kind="mine">{t("profile.pattern.mine")}</span>
                    <span data-kind="peers">{t("profile.pattern.peers")}</span>
                </p>
            </div>
            <div className="nl-profile-pattern__body">
                <svg
                    className="nl-profile-pattern__radar"
                    viewBox="48 0 288 240"
                >
                    {RINGS.map((ratio) => (
                        <polygon
                            key={ratio}
                            points={polygon(
                                PATTERN_AXES.map(() => ratio * 100)
                            )}
                            data-part="ring"
                        />
                    ))}
                    {PATTERN_AXES.map((axis, index) => {
                        const end = point(index, 1);
                        const label = point(index, 1.28);
                        return (
                            <g key={axis}>
                                <line
                                    x1={CENTER.x}
                                    y1={CENTER.y}
                                    x2={end.x}
                                    y2={end.y}
                                    data-part="spoke"
                                />
                                <text
                                    x={label.x}
                                    y={label.y}
                                    textAnchor="middle"
                                    dominantBaseline="middle"
                                >
                                    {t(`pattern.axis.${axis}`)}
                                </text>
                            </g>
                        );
                    })}
                </svg>
                <dl className="nl-profile-pattern__rows">
                    {PATTERN_AXES.map((axis) => (
                        <div key={axis} className="nl-profile-pattern__row">
                            <dt className="nl-control">
                                {t(`pattern.axis.${axis}`)}
                            </dt>
                            <dd className="nl-profile-pattern__track nl-skeleton" />
                            <dd className="nl-metric-value">
                                <SkeletonText
                                    className="nl-metric-value"
                                    sample="00"
                                />
                            </dd>
                            <dd className="nl-metadata nl-muted" />
                        </div>
                    ))}
                </dl>
            </div>
        </section>
    );
}
