"use client";

import { X } from "lucide-react";
import { useId, useRef, useState } from "react";

import ActionButton from "@/components/ui/action-button";
import { Checkbox } from "@/components/ui/checkbox";
import Disclosure from "@/components/ui/disclosure";
import { FormField, Input, TextArea } from "@/components/ui/form-field";
import IconButton from "@/components/ui/icon-button";
import ResponsiveDialog from "@/components/ui/responsive-dialog";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select } from "@/components/ui/select";
import {
    POLL_MAX_OPTIONS,
    POLL_OPTION_MAX_LENGTH,
    POLL_QUESTION_MAX_LENGTH,
    POLL_RESULT_VISIBILITIES,
    type PollInput,
    type PollValidationError,
    validatePollInput,
} from "@/features/polls/schemas/poll-schema";
import useTabIndicator from "@/lib/hooks/use-tab-indicator";
import type { Locale } from "@/lib/i18n/routing";

export interface PollBuilderLabels {
    title: string;
    question: string;
    options: string;
    addOption: string;
    pasteOptions: string;
    pasteHelp: string;
    optionHelp: string;
    removeOption: string;
    single: string;
    multiple: string;
    choiceWay: string;
    maxChoices: string;
    voters: string;
    votersHidden: string;
    votersShown: string;
    advanced: string;
    closesAt: string;
    closesHelp: string;
    results: string;
    resultOptions: Record<(typeof POLL_RESULT_VISIBILITIES)[number], string>;
    allowAddOptions: string;
    cancel: string;
    submit: string;
    locked: string;
    errors: Record<PollValidationError, string>;
    localeLabels?: Record<Locale, string>;
}

/**
 * 투표 만들기 창은 고르는 방법, 질문, 선택지, 익명, 자세히(마감, 결과 공개, 선택지 추가)로 이룹니다.
 * 미리보기는 두지 않습니다(Discourse와 Strawpoll 둘 다 없습니다). 엔터, 선택지 추가, 여러 줄 붙여넣기 세 경로를 모두 줍니다.
 * 표가 들어온 뒤(`locked`)에는 마감 시각과 선택지 추가만 열어 두고, 공개판이 있는 이벤트 글(`published`)은 마감 시각만 열어 둡니다.
 */
export default function PollBuilderDialog({
    open,
    onOpenChange,
    value,
    onSave,
    onCancel,
    labels,
    locales,
    locked = false,
    published = false,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    value: PollInput;
    onSave: (poll: PollInput) => void;
    /** 저장하지 않고 닫았을 때 부릅니다. 만들다 만 빈 투표를 여는 쪽이 치웁니다. */
    onCancel?: () => void;
    labels: PollBuilderLabels;
    /** 공지는 ko, ja, en 세 벌이고 이벤트는 쓴 언어 한 벌입니다. */
    locales: Locale[];
    locked?: boolean;
    published?: boolean;
}) {
    const id = useId();
    const [draft, setDraft] = useState(value);
    const [locale, setLocale] = useState<Locale>(locales[0]);
    const localeTabs = useRef<HTMLDivElement>(null);
    useTabIndicator(localeTabs, locale);
    const [error, setError] = useState<PollValidationError | null>(null);
    const [paste, setPaste] = useState(false);
    const [pasted, setPasted] = useState("");
    // 엔터로 만든 칸으로 커서를 옮깁니다. 안 옮기면 앞 칸에 계속 써집니다.
    const [focusIndex, setFocusIndex] = useState<number | null>(null);

    const setOption = (index: number, text: string) =>
        setDraft((prev) => ({
            ...prev,
            options: prev.options.map((option, item) =>
                item === index
                    ? { ...option, text: { ...option.text, [locale]: text } }
                    : option
            ),
        }));
    const addOption = (index = draft.options.length) => {
        setDraft((prev) => ({
            ...prev,
            options: [
                ...prev.options.slice(0, index),
                { text: {} },
                ...prev.options.slice(index),
            ],
        }));
        setFocusIndex(index);
    };
    const removeOption = (index: number) =>
        setDraft((prev) => ({
            ...prev,
            options: prev.options.filter((_, item) => item !== index),
        }));

    function applyPaste() {
        const lines = pasted
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean)
            .slice(0, POLL_MAX_OPTIONS);
        if (lines.length === 0) return;
        setDraft((prev) => ({
            ...prev,
            options: lines.map((text) => ({ text: { [locale]: text } })),
        }));
        setPaste(false);
        setPasted("");
    }

    function save() {
        const invalid = validatePollInput(draft);
        if (invalid) {
            setError(invalid);
            return;
        }
        setError(null);
        onSave(draft);
        onOpenChange(false);
    }

    const close = () => {
        onCancel?.();
        onOpenChange(false);
    };

    const submit = <ActionButton onClick={save}>{labels.submit}</ActionButton>;

    // 폰 전체 화면에서는 머리의 닫기 단추가 닫기를 맡으므로 발에 주 동작 하나만 둡니다.
    return (
        <ResponsiveDialog
            open={open}
            onOpenChange={(next) => (next ? onOpenChange(true) : close())}
            title={labels.title}
            modalFooter={
                <>
                    <ActionButton variant="secondary" onClick={close}>
                        {labels.cancel}
                    </ActionButton>
                    {submit}
                </>
            }
            fullScreenFooter={submit}
        >
            <div className="nl-poll-builder">
                {locked ? (
                    <p className="nl-control nl-muted" role="status">
                        {labels.locked}
                    </p>
                ) : null}
                {locales.length > 1 && labels.localeLabels ? (
                    <div
                        ref={localeTabs}
                        role="tablist"
                        aria-label={labels.question}
                        className="nl-tabs"
                    >
                        {locales.map((item) => (
                            <button
                                key={item}
                                type="button"
                                role="tab"
                                aria-selected={locale === item}
                                data-state={
                                    locale === item ? "active" : "inactive"
                                }
                                className="nl-tabs__item nl-control"
                                onClick={() => setLocale(item)}
                            >
                                {labels.localeLabels?.[item]}
                            </button>
                        ))}
                    </div>
                ) : null}

                <FormField id={`${id}-way`} label={labels.choiceWay}>
                    <SegmentedControl
                        label={labels.choiceWay}
                        value={draft.multiple ? "multiple" : "single"}
                        onValueChange={(next) => {
                            // 표가 들어온 뒤에는 고르는 방법을 바꾸지 못합니다.
                            if (locked) return;
                            setDraft((prev) => ({
                                ...prev,
                                multiple: next === "multiple",
                                maxChoices:
                                    next === "multiple"
                                        ? prev.maxChoices
                                        : null,
                            }));
                        }}
                        options={[
                            {
                                value: "single",
                                label: labels.single,
                                disabled: published,
                            },
                            {
                                value: "multiple",
                                label: labels.multiple,
                                disabled: published,
                            },
                        ]}
                    />
                </FormField>

                <FormField
                    id={`${id}-question`}
                    label={labels.question}
                    error={
                        error === "question"
                            ? labels.errors.question
                            : undefined
                    }
                >
                    <Input
                        id={`${id}-question`}
                        lang={locale}
                        maxLength={POLL_QUESTION_MAX_LENGTH}
                        value={draft.question[locale] ?? ""}
                        readOnly={locked || published}
                        onChange={(event) =>
                            setDraft((prev) => ({
                                ...prev,
                                question: {
                                    ...prev.question,
                                    [locale]: event.target.value,
                                },
                            }))
                        }
                    />
                </FormField>

                <FormField
                    id={`${id}-options`}
                    label={labels.options}
                    help={labels.optionHelp}
                    error={
                        error === "options"
                            ? labels.errors.options
                            : error === "duplicate"
                              ? labels.errors.duplicate
                              : undefined
                    }
                >
                    <div className="nl-poll-builder__options">
                        {draft.options.map((option, index) => {
                            const saved = option.id !== undefined;
                            return (
                                <div
                                    className="nl-poll-builder__option nl-inline"
                                    key={option.id ?? `new-${index}`}
                                >
                                    <Input
                                        id={
                                            index === 0
                                                ? `${id}-options`
                                                : undefined
                                        }
                                        ref={(
                                            node: HTMLInputElement | null
                                        ) => {
                                            if (!node || focusIndex !== index)
                                                return;
                                            node.focus();
                                            setFocusIndex(null);
                                        }}
                                        lang={locale}
                                        maxLength={POLL_OPTION_MAX_LENGTH}
                                        value={option.text[locale] ?? ""}
                                        readOnly={
                                            published || (locked && saved)
                                        }
                                        onChange={(event) =>
                                            setOption(index, event.target.value)
                                        }
                                        onKeyDown={(event) => {
                                            if (event.key !== "Enter") return;
                                            event.preventDefault();
                                            if (
                                                published ||
                                                draft.options.length >=
                                                    POLL_MAX_OPTIONS
                                            )
                                                return;
                                            addOption(index + 1);
                                        }}
                                    />
                                    <IconButton
                                        label={labels.removeOption}
                                        disabled={
                                            published ||
                                            (locked && saved) ||
                                            draft.options.length <= 2
                                        }
                                        onClick={() => removeOption(index)}
                                    >
                                        <X className="nl-icon" aria-hidden />
                                    </IconButton>
                                </div>
                            );
                        })}
                    </div>
                    <div className="nl-poll-builder__option-actions">
                        <ActionButton
                            variant="secondary"
                            size="sm"
                            disabled={
                                published ||
                                draft.options.length >= POLL_MAX_OPTIONS
                            }
                            onClick={() => addOption()}
                        >
                            {labels.addOption}
                        </ActionButton>
                        {!locked && !published ? (
                            <ActionButton
                                variant="ghost"
                                size="sm"
                                onClick={() => setPaste((prev) => !prev)}
                            >
                                {labels.pasteOptions}
                            </ActionButton>
                        ) : null}
                    </div>
                    {paste ? (
                        <FormField
                            id={`${id}-paste`}
                            label={labels.pasteOptions}
                            help={labels.pasteHelp}
                        >
                            <TextArea
                                id={`${id}-paste`}
                                rows={4}
                                value={pasted}
                                onChange={(event) =>
                                    setPasted(event.target.value)
                                }
                                onBlur={applyPaste}
                            />
                        </FormField>
                    ) : null}
                </FormField>

                {draft.multiple ? (
                    <FormField
                        id={`${id}-max`}
                        label={labels.maxChoices}
                        error={
                            error === "maxChoices"
                                ? labels.errors.maxChoices
                                : undefined
                        }
                    >
                        <Input
                            id={`${id}-max`}
                            type="number"
                            min={2}
                            max={draft.options.length}
                            value={draft.maxChoices ?? ""}
                            readOnly={published}
                            onChange={(event) =>
                                setDraft((prev) => ({
                                    ...prev,
                                    maxChoices: event.target.value
                                        ? Number(event.target.value)
                                        : null,
                                }))
                            }
                        />
                    </FormField>
                ) : null}

                <FormField id={`${id}-voters`} label={labels.voters}>
                    <SegmentedControl
                        label={labels.voters}
                        value={draft.showVoters ? "shown" : "hidden"}
                        onValueChange={(next) =>
                            setDraft((prev) => ({
                                ...prev,
                                showVoters: next === "shown",
                            }))
                        }
                        options={[
                            {
                                value: "hidden",
                                label: labels.votersHidden,
                                disabled: published,
                            },
                            {
                                value: "shown",
                                label: labels.votersShown,
                                disabled: published,
                            },
                        ]}
                    />
                </FormField>

                <Disclosure compact row title={labels.advanced}>
                    <FormField
                        id={`${id}-closes`}
                        label={labels.closesAt}
                        help={labels.closesHelp}
                        error={
                            error === "closesAt"
                                ? labels.errors.closesAt
                                : undefined
                        }
                    >
                        <Input
                            id={`${id}-closes`}
                            type="date"
                            value={draft.closesAt ?? ""}
                            onChange={(event) =>
                                setDraft((prev) => ({
                                    ...prev,
                                    closesAt: event.target.value || null,
                                }))
                            }
                        />
                    </FormField>
                    <FormField id={`${id}-results`} label={labels.results}>
                        <Select
                            id={`${id}-results`}
                            value={draft.results}
                            disabled={published}
                            onValueChange={(next) =>
                                setDraft((prev) => ({
                                    ...prev,
                                    results: next as PollInput["results"],
                                }))
                            }
                            options={POLL_RESULT_VISIBILITIES.map((item) => ({
                                value: item,
                                label: labels.resultOptions[item],
                            }))}
                        />
                    </FormField>
                    <Checkbox
                        label={labels.allowAddOptions}
                        checked={draft.allowAddOptions}
                        disabled={published}
                        onChange={(event) =>
                            setDraft((prev) => ({
                                ...prev,
                                allowAddOptions: event.target.checked,
                            }))
                        }
                    />
                </Disclosure>
            </div>
        </ResponsiveDialog>
    );
}
