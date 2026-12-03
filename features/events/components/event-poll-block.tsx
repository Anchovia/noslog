"use client";

import { ChartNoAxesColumn } from "lucide-react";

import ActionButton from "@/components/ui/action-button";
import type { PollSectionLabels } from "@/features/polls/components/poll-form-section";
import {
    pickLocaleText,
    type PollInput,
} from "@/features/polls/schemas/poll-schema";
import type { Locale } from "@/lib/i18n/routing";

export default function EventPollBlock({
    value,
    locale,
    labels,
    votes,
    locked,
    onEdit,
    onRemove,
}: {
    value: PollInput;
    locale: Locale;
    labels: PollSectionLabels;
    votes: number;
    locked: boolean;
    onEdit: () => void;
    onRemove: () => void;
}) {
    return (
        <section className="nl-event-editor__poll">
            <div className="nl-event-editor__poll-head">
                <h2 className="nl-component-title">
                    <ChartNoAxesColumn className="nl-icon-small" aria-hidden />
                    {pickLocaleText(value.question, locale)}
                </h2>
                <div className="nl-event-editor__poll-actions">
                    <ActionButton variant="ghost" size="sm" onClick={onEdit}>
                        {labels.edit}
                    </ActionButton>
                    <ActionButton
                        variant="ghost"
                        size="sm"
                        disabled={locked}
                        onClick={onRemove}
                    >
                        {labels.remove}
                    </ActionButton>
                </div>
            </div>
            <ul className="nl-event-editor__poll-options">
                {value.options.map((option, index) => (
                    <li key={option.id ?? index} className="nl-control">
                        {pickLocaleText(option.text, locale)}
                    </li>
                ))}
            </ul>
            {votes > 0 ? (
                <p className="nl-metadata nl-muted">{labels.votes(votes)}</p>
            ) : null}
        </section>
    );
}
