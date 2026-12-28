"use client";

import type {
    ChangeEvent,
    ClipboardEvent,
    DragEvent,
    KeyboardEvent,
} from "react";
import { useEffect, useRef } from "react";
import { toast } from "sonner";

import {
    IMAGE_ACCEPT,
    imageFileValidationError,
} from "@/lib/image-upload-rules";

export type Tool =
    | "heading"
    | "subheading"
    | "bold"
    | "italic"
    | "strike"
    | "quote"
    | "code"
    | "table"
    | "rule"
    | "list"
    | "ordered"
    | "link";

// 줄 앞에 기호를 붙이는 도구이며 고른 줄 전부에 붙입니다.
const LINE_PREFIX: Partial<Record<Tool, string>> = {
    heading: "## ",
    subheading: "### ",
    quote: "> ",
    list: "- ",
    ordered: "1. ",
};

// 고른 글자를 감싸는 도구이며 감싼 뒤 안쪽 글자를 고른 상태로 둡니다.
const WRAP: Partial<Record<Tool, string>> = {
    bold: "**",
    italic: "*",
    strike: "~~",
    code: "`",
};

export function applyMarkdownTool(
    value: string,
    start: number,
    end: number,
    tool: Tool,
    /** 표 틀입니다. 머리와 칸 글자는 화면 말을 따르므로 부르는 쪽이 줍니다. */
    tableBlock = "| A | B |\n| --- | --- |\n|  |  |"
) {
    const prefix = LINE_PREFIX[tool];
    if (prefix) {
        const lineStart = value.lastIndexOf("\n", start - 1) + 1;
        const block = value.slice(lineStart, end);
        const next = block
            .split("\n")
            .map((line) => `${prefix}${line}`)
            .join("\n");
        return {
            value: value.slice(0, lineStart) + next + value.slice(end),
            start: start + prefix.length,
            end: lineStart + next.length,
        };
    }
    const selected = value.slice(start, end);
    const wrap = WRAP[tool];
    if (wrap) {
        return {
            value: `${value.slice(0, start)}${wrap}${selected}${wrap}${value.slice(end)}`,
            start: start + wrap.length,
            end: start + wrap.length + selected.length,
        };
    }
    // 덩이로 넣는 도구(구분선, 표)는 앞뒤로 빈 줄을 만들어 문단이 붙지 않게 합니다.
    if (tool === "rule" || tool === "table") {
        const body = tool === "rule" ? "---" : tableBlock;
        const before = value.slice(0, start).replace(/\n*$/u, "");
        const after = value.slice(end).replace(/^\n*/u, "");
        const head = before ? `${before}\n\n` : "";
        const block = `${head}${body}`;
        return {
            value: `${block}${after ? `\n\n${after}` : "\n"}`,
            start: head.length,
            end: head.length + body.length,
        };
    }
    // 링크는 고른 글자를 링크 글자로 바꾸고 주소 자리를 고른 상태로 둡니다.
    const text = `[${selected}](https://)`;
    const urlStart = start + selected.length + 3;
    return {
        value: value.slice(0, start) + text + value.slice(end),
        start: urlStart,
        end: urlStart + "https://".length,
    };
}

/** 마크다운 입력칸의 동작입니다. 서식 적용, 이미지 올리기, 단축키를 맡고 모양은 부르는 쪽이 그립니다. */
export function useMarkdownInput({
    value,
    onChange,
    inputRef,
    maxLength,
    labels,
    onUploadImage,
    onPrimaryAction,
}: {
    value: string;
    onChange: (value: string) => void;
    inputRef?: (node: HTMLTextAreaElement | null) => void;
    maxLength?: number;
    labels: {
        tableBlock?: string;
        uploading?: string;
        invalidImage?: string;
        uploadFailed?: string;
    };
    onUploadImage?: (file: File) => Promise<string>;
    onPrimaryAction?: () => void;
}) {
    const textarea = useRef<HTMLTextAreaElement | null>(null);
    const fileInput = useRef<HTMLInputElement | null>(null);
    const uploads = useRef(0);
    // 올리는 동안 사용자가 계속 쓰므로 자리 표시를 바꿀 때는 가장 최근 값에서 바꿉니다.
    const latest = useRef(value);
    useEffect(() => {
        latest.current = value;
    }, [value]);
    const change = (next: string) => {
        latest.current = next;
        onChange(next);
    };

    // 커서 자리에 올리는 중 표시 `![올리는 중... n]()`을 넣고, 끝나면 `![](주소)`로 바꾸고, 실패하면 자리 표시를 지웁니다.
    function insertImages(files: File[]) {
        if (!onUploadImage) return;
        const node = textarea.current;
        const images = files.filter((file) => {
            const ok = imageFileValidationError(file) === null;
            if (!ok && labels.invalidImage) toast.error(labels.invalidImage);
            return ok;
        });
        let cursor = node?.selectionStart ?? latest.current.length;
        for (const file of images) {
            const marker = `![${labels.uploading ?? "…"} ${(uploads.current += 1)}]()`;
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
                            : (labels.uploadFailed ?? "")
                    );
                });
        }
    }

    // 붙여 넣기와 끌어다 놓기는 올리기를 받고 파일이 있을 때만 가로챕니다.
    function insertFromEvent(
        event: { preventDefault: () => void },
        list: FileList
    ) {
        const files = [...list];
        if (!onUploadImage || !files.length) return;
        event.preventDefault();
        insertImages(files);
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
        if (maxLength && result.value.length > maxLength) return;
        change(result.value);
        requestAnimationFrame(() => {
            node.focus();
            node.setSelectionRange(result.start, result.end);
        });
    }

    return {
        apply,
        openFilePicker: () => fileInput.current?.click(),
        textareaProps: {
            ref: (node: HTMLTextAreaElement | null) => {
                textarea.current = node;
                inputRef?.(node);
            },
            onChange: (event: ChangeEvent<HTMLTextAreaElement>) =>
                change(event.target.value),
            // 굵게와 기울임 단축키는 확인한 에디터가 모두 쓰는 두 가지만 둡니다.
            onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => {
                if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
                if (event.key === "Enter" && onPrimaryAction) {
                    event.preventDefault();
                    onPrimaryAction();
                    return;
                }
                const key = event.key.toLowerCase();
                if (key !== "b" && key !== "i") return;
                event.preventDefault();
                apply(key === "b" ? "bold" : "italic");
            },
            onPaste: (event: ClipboardEvent<HTMLTextAreaElement>) =>
                insertFromEvent(event, event.clipboardData.files),
            onDragOver: (event: DragEvent<HTMLTextAreaElement>) => {
                if (onUploadImage && event.dataTransfer.types.includes("Files"))
                    event.preventDefault();
            },
            onDrop: (event: DragEvent<HTMLTextAreaElement>) =>
                insertFromEvent(event, event.dataTransfer.files),
        },
        fileInputProps: {
            ref: fileInput,
            type: "file",
            accept: IMAGE_ACCEPT,
            multiple: true,
            hidden: true,
            onChange: (event: ChangeEvent<HTMLInputElement>) => {
                insertImages([...(event.target.files ?? [])]);
                event.target.value = "";
            },
        },
    };
}
