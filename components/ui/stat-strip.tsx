import type { ReactNode } from "react";

import { SkeletonText } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import type { StatTone } from "@/lib/music/score-tone";

export interface StatStripItem {
    key: string;
    label: ReactNode;
    value: ReactNode;
    unit?: ReactNode;
    tone?: StatTone;
    color?: string;
}

export default function StatStrip({
    items,
    label,
    className,
    header,
    footer,
    pending = false,
}: {
    items: (StatStripItem | null | false | undefined)[];
    label?: string;
    className?: string;
    header?: ReactNode;
    footer?: ReactNode;
    pending?: boolean;
}) {
    const visible = items.filter((item): item is StatStripItem =>
        Boolean(item && item.value !== null && item.value !== undefined)
    );
    if (!visible.length && !footer && !header) return null;
    const strip = visible.length ? (
        <dl
            className={cn("nl-stat-strip", className)}
            aria-label={label}
            aria-busy={pending || undefined}
            data-pending={pending || undefined}
        >
            {visible.map((item) => (
                <div key={item.key} className="nl-stat-strip__cell">
                    <dt className="nl-caption">{item.label}</dt>
                    <dd
                        className="nl-stat-strip__value nl-entity-title nl-entity-title--numeric"
                        data-tone={item.tone}
                        style={item.color ? { color: item.color } : undefined}
                    >
                        {item.value}
                        {item.unit ? (
                            <span className="nl-body-secondary nl-muted">
                                {item.unit}
                            </span>
                        ) : null}
                    </dd>
                </div>
            ))}
        </dl>
    ) : null;
    if (!footer && !header) return strip;
    return (
        <div
            className="nl-stat-card"
            aria-busy={pending || undefined}
            data-pending={pending || undefined}
        >
            {header}
            {strip}
            {footer}
        </div>
    );
}

export function StatStripSkeleton({
    labels,
    className,
}: {
    labels: ReactNode[];
    className?: string;
}) {
    return (
        <dl className={cn("nl-stat-strip", className)} aria-hidden="true">
            {labels.map((label, index) => (
                <div key={index} className="nl-stat-strip__cell">
                    <dt className="nl-caption">{label}</dt>
                    <dd className="nl-stat-strip__value nl-entity-title nl-entity-title--numeric">
                        <SkeletonText
                            className="nl-stat-strip__value"
                            sample="000,000"
                        />
                    </dd>
                </div>
            ))}
        </dl>
    );
}
