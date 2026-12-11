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
import type { ClipboardEvent, DragEvent, ReactNode, Ref } from "react";
import { useEffect, useImperativeHandle, useRef } from "react";
import { toast } from "sonner";

import ActionMenu from "@/components/ui/action-menu";
import IconButton from "@/components/ui/icon-button";
import { applyMarkdownTool } from "@/components/ui/markdown-editor";
import {
    IMAGE_ACCEPT,
    imageFileValidationError,
} from "@/lib/image-upload-rules";

type Tool = Parameters<typeof applyMarkdownTool>[3];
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

export interface EventBodyLabels {
    tools: string;
    heading: string;
    subheading: string;
    bold: string;
    italic: string;
    strike: string;
    quote: string;
    code: string;
    table: string;
    rule: string;
    list: string;
    ordered: string;
    link: string;
    tableBlock: string;
    uploading: string;
    invalidImage: string;
    uploadFailed: string;
}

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
    labels,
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
    labels: EventBodyLabels;
    onUploadImage: (file: File) => Promise<string>;
    onPrimaryAction: () => void;
    controlRef: Ref<EventBodyHandle>;
}) {
    const textarea = useRef<HTMLTextAreaElement | null>(null);
    const fileInput = useRef<HTMLInputElement | null>(null);
    const uploads = useRef(0);
    const latest = useRef(value);
    useEffect(() => {
        latest.current = value;
    }, [value]);
    const change = (next: string) => {
        latest.current = next;
        onChange(next);
    };

    function insertImages(files: File[]) {
        const node = textarea.current;
        const images = files.filter((file) => {
            const ok = imageFileValidationError(file) === null;
            if (!ok) toast.error(labels.invalidImage);
            return ok;
        });
        let cursor = node?.selectionStart ?? latest.current.length;
        for (const file of images) {
            const marker = `![${labels.uploading} ${(uploads.current += 1)}]()`;
            const current = latest.current;
            const before = current.slice(0, cursor);
            const pad = before && !before.endsWith("\n") ? "\n\n" : "";
            change(`${before}${pad}${marker}\n\n${current.slice(cursor)}`);
            cursor = before.length + pad.length + marker.length + 2;
            onUploadImage(file)
                .then((url) =>
                    change(latest.current.replace(marker, `![](${url})`))
                )
                .catch((error: unknown) => {
                    change(latest.current.replace(`${marker}\n\n`, ""));
                    toast.error(
                        error instanceof Error && error.message
                            ? error.message
                            : labels.uploadFailed
                    );
                });
        }
    }

    function apply(tool: Tool) {
        const node = textarea.current;
        if (!node) return;
        const result = applyMarkdownTool(
            value,
            node.selectionStart,
            node.selectionEnd,
            tool,
            labels.tableBlock
        );
        if (result.value.length > maxLength) return;
        change(result.value);
        requestAnimationFrame(() => {
            node.focus();
            node.setSelectionRange(result.start, result.end);
        });
    }

    useImperativeHandle(controlRef, () => ({
        insertImage: () => fileInput.current?.click(),
        insertLink: () => apply("link"),
    }));

    function pastedFiles(event: ClipboardEvent<HTMLTextAreaElement>) {
        const files = [...event.clipboardData.files];
        if (!files.length) return;
        event.preventDefault();
        insertImages(files);
    }
    function droppedFiles(event: DragEvent<HTMLTextAreaElement>) {
        const files = [...event.dataTransfer.files];
        if (!files.length) return;
        event.preventDefault();
        insertImages(files);
    }

    return (
        <div className="nl-event-editor__body-field">
            <div
                role="toolbar"
                aria-label={labels.tools}
                aria-controls={id}
                className="nl-event-editor__format"
            >
                {TOOLS.map(({ tool, icon }) => (
                    <IconButton
                        key={tool}
                        label={labels[tool as keyof EventBodyLabels]}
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
                        label={labels.tools}
                        items={TOOLS.filter(
                            ({ tool }) => !PHONE_FIRST.includes(tool)
                        ).map(({ tool }) => ({
                            label: labels[tool as keyof EventBodyLabels],
                            onSelect: () => apply(tool),
                        }))}
                    />
                </span>
            </div>
            <textarea
                ref={(node) => {
                    textarea.current = node;
                    inputRef?.(node);
                }}
                id={id}
                value={value}
                maxLength={maxLength}
                placeholder={placeholder}
                aria-invalid={invalid || undefined}
                aria-describedby={describedBy}
                className="nl-event-editor__body-input"
                onChange={(event) => change(event.target.value)}
                onKeyDown={(event) => {
                    if (!(event.metaKey || event.ctrlKey) || event.altKey)
                        return;
                    if (event.key === "Enter") {
                        event.preventDefault();
                        onPrimaryAction();
                        return;
                    }
                    const key = event.key.toLowerCase();
                    if (key !== "b" && key !== "i") return;
                    event.preventDefault();
                    apply(key === "b" ? "bold" : "italic");
                }}
                onBlur={onBlur}
                onPaste={pastedFiles}
                onDragOver={(event) => {
                    if (event.dataTransfer.types.includes("Files"))
                        event.preventDefault();
                }}
                onDrop={droppedFiles}
            />
            <input
                ref={fileInput}
                type="file"
                accept={IMAGE_ACCEPT}
                multiple
                hidden
                onChange={(event) => {
                    insertImages([...(event.target.files ?? [])]);
                    event.target.value = "";
                }}
            />
        </div>
    );
}
