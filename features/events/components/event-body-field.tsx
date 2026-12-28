"use client";

import {
    Bold,
    Code,
    Heading2,
    Heading3,
    Italic,
    Link2,
    List,
    ListOrdered,
    Minus,
    Quote,
    Strikethrough,
    Table,
} from "lucide-react";
import type { ReactNode, Ref } from "react";
import { useImperativeHandle } from "react";

import { useTranslations } from "@/components/i18n/locale-provider";
import ActionMenu from "@/components/ui/action-menu";
import IconButton from "@/components/ui/icon-button";
import {
    type Tool,
    useMarkdownInput,
} from "@/components/ui/use-markdown-input";

// 폰 폭(672 미만)에서 막대 앞에 남기는 서식입니다. 나머지는 점 세 개 메뉴로 갑니다.
const PHONE_FIRST: Tool[] = [
    "heading",
    "subheading",
    "bold",
    "italic",
    "strike",
];
const TOOLS: { tool: Tool; icon: ReactNode }[] = [
    { tool: "heading", icon: <Heading2 className="nl-icon" aria-hidden /> },
    { tool: "subheading", icon: <Heading3 className="nl-icon" aria-hidden /> },
    { tool: "bold", icon: <Bold className="nl-icon" aria-hidden /> },
    { tool: "italic", icon: <Italic className="nl-icon" aria-hidden /> },
    { tool: "strike", icon: <Strikethrough className="nl-icon" aria-hidden /> },
    { tool: "quote", icon: <Quote className="nl-icon" aria-hidden /> },
    { tool: "code", icon: <Code className="nl-icon" aria-hidden /> },
    { tool: "table", icon: <Table className="nl-icon" aria-hidden /> },
    { tool: "rule", icon: <Minus className="nl-icon" aria-hidden /> },
    { tool: "list", icon: <List className="nl-icon" aria-hidden /> },
    { tool: "ordered", icon: <ListOrdered className="nl-icon" aria-hidden /> },
    { tool: "link", icon: <Link2 className="nl-icon" aria-hidden /> },
];

export interface EventBodyHandle {
    insertImage: () => void;
    insertLink: () => void;
}

export default function EventBodyField({
    id,
    value,
    onChange,
    onBlur,
    inputRef,
    maxLength,
    invalid,
    describedBy,
    placeholder,
    onUploadImage,
    onPrimaryAction,
    controlRef,
}: {
    id: string;
    value: string;
    onChange: (value: string) => void;
    onBlur?: () => void;
    inputRef?: (node: HTMLTextAreaElement | null) => void;
    maxLength: number;
    invalid: boolean;
    describedBy?: string;
    placeholder: string;
    onUploadImage: (file: File) => Promise<string>;
    onPrimaryAction: () => void;
    controlRef: Ref<EventBodyHandle>;
}) {
    const t = useTranslations();
    const { textareaProps, fileInputProps, openFilePicker, apply } =
        useMarkdownInput({
            value,
            onChange,
            inputRef,
            maxLength,
            labels: {
                tableBlock: t("events.editor.tableBlock"),
                uploading: t("events.editor.uploading"),
                invalidImage: t("events.invalidImage"),
                uploadFailed: t("events.uploadFailed"),
            },
            onUploadImage,
            onPrimaryAction,
        });

    useImperativeHandle(controlRef, () => ({
        insertImage: openFilePicker,
        insertLink: () => apply("link"),
    }));

    return (
        <div className="nl-event-editor__body-field">
            <div
                role="toolbar"
                aria-label={t("events.editor.tools")}
                aria-controls={id}
                className="nl-event-editor__format"
            >
                {TOOLS.map(({ tool, icon }) => (
                    <IconButton
                        key={tool}
                        label={t(`events.editor.${tool}`)}
                        size="compact"
                        className={
                            PHONE_FIRST.includes(tool)
                                ? undefined
                                : "nl-event-editor__format-extra"
                        }
                        // 눌러도 입력칸의 포커스와 고른 자리를 지킵니다.
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => apply(tool)}
                    >
                        {icon}
                    </IconButton>
                ))}
                <span className="nl-event-editor__format-more">
                    <ActionMenu
                        label={t("events.editor.tools")}
                        items={TOOLS.filter(
                            ({ tool }) => !PHONE_FIRST.includes(tool)
                        ).map(({ tool }) => ({
                            label: t(`events.editor.${tool}`),
                            onSelect: () => apply(tool),
                        }))}
                    />
                </span>
            </div>
            <textarea
                {...textareaProps}
                id={id}
                value={value}
                maxLength={maxLength}
                placeholder={placeholder}
                aria-invalid={invalid || undefined}
                aria-describedby={describedBy}
                className="nl-event-editor__body-input"
                onBlur={onBlur}
            />
            <input {...fileInputProps} />
        </div>
    );
}
