"use client";

import {
    Bold,
    Code,
    Heading,
    ImagePlus,
    Italic,
    Link2,
    List,
    ListOrdered,
    Minus,
    Quote,
    Strikethrough,
    Table,
} from "lucide-react";
import type { ReactNode } from "react";
import { useId, useRef, useState } from "react";

import ActionButton from "@/components/ui/action-button";
import ActionMenu from "@/components/ui/action-menu";
import FullScreenDialog from "@/components/ui/full-screen-dialog";
import IconButton from "@/components/ui/icon-button";
import {
    type Tool,
    useMarkdownInput,
} from "@/components/ui/use-markdown-input";
import useTabIndicator from "@/lib/hooks/use-tab-indicator";

/** 머리 줄에 아이콘으로 나오는 도구입니다. 소제목은 단계 메뉴라 여기 없습니다. */
const TOOLBAR: Exclude<Tool, "heading" | "subheading">[] = [
    "bold",
    "italic",
    "strike",
    "quote",
    "code",
    "table",
    "rule",
    "list",
    "ordered",
    "link",
];

export interface MarkdownEditorLabels {
    write: string;
    preview: string;
    tabs: string;
    tools: string;
    empty: string;
    /** 미리보기 창에서 편집으로 돌아가는 버튼 */
    back: string;
    /** 소제목 단계 메뉴이며 트리거와 두 항목으로 이뤄집니다. */
    headings: string;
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
    /** 표 버튼이 넣는 틀입니다. 머리와 칸 글자는 화면 말이라 부르는 쪽이 줍니다. */
    tableBlock?: string;
    /** 본문 이미지이며 올리기를 받을 때만 씁니다. */
    image?: string;
    uploading?: string;
    invalidImage?: string;
    uploadFailed?: string;
}

const TOOL_ICONS: Record<Exclude<Tool, "heading" | "subheading">, ReactNode> = {
    bold: <Bold className="nl-icon" aria-hidden />,
    italic: <Italic className="nl-icon" aria-hidden />,
    strike: <Strikethrough className="nl-icon" aria-hidden />,
    quote: <Quote className="nl-icon" aria-hidden />,
    code: <Code className="nl-icon" aria-hidden />,
    table: <Table className="nl-icon" aria-hidden />,
    rule: <Minus className="nl-icon" aria-hidden />,
    list: <List className="nl-icon" aria-hidden />,
    ordered: <ListOrdered className="nl-icon" aria-hidden />,
    link: <Link2 className="nl-icon" aria-hidden />,
};

/**
 * 마크다운 입력입니다. 쓰기와 미리보기 탭과 서식 버튼으로 이뤄집니다(GitHub 구조).
 * 상자는 입력칸 경계에 모서리 control이고, 머리 줄은 컨트롤 높이입니다(탭과 서식 버튼 모두 L). 입력은 14/20, 안쪽 8/12이고 처음 8줄에서 35줄까지 늘어납니다.
 * 서식 버튼은 렌더러가 그리는 요소(제목, 굵게, 목록, 번호, 링크, 이미지)만 둡니다. 미리보기는 공개 화면 렌더러를 받아 그립니다.
 */
export default function MarkdownEditor({
    id,
    value,
    onChange,
    onBlur,
    name,
    inputRef,
    lang,
    maxLength,
    invalid,
    describedBy,
    readOnly,
    labels,
    renderPreview,
    onUploadImage,
    onPrimaryAction,
}: {
    id: string;
    value: string;
    onChange: (value: string) => void;
    onBlur?: () => void;
    name?: string;
    /** react-hook-form `field.ref` 같은 콜백 ref이며 오류 때 포커스를 받습니다. */
    inputRef?: (node: HTMLTextAreaElement | null) => void;
    lang?: string;
    maxLength?: number;
    invalid?: boolean;
    describedBy?: string;
    readOnly?: boolean;
    labels: MarkdownEditorLabels;
    renderPreview: (value: string) => ReactNode;
    /** 이미지 한 장을 올리고 공개 주소를 돌려줍니다. 있으면 이미지 버튼, 붙여 넣기, 끌어다 놓기가 켜집니다. */
    onUploadImage?: (file: File) => Promise<string>;
    /** Ctrl/Cmd + Enter로 부르는 주 동작입니다(게시, 게시 요청). */
    onPrimaryAction?: () => void;
}) {
    const tabsId = useId();
    const [mode, setMode] = useState<"write" | "preview">("write");
    const tabList = useRef<HTMLDivElement>(null);
    useTabIndicator(tabList, mode);
    const { textareaProps, fileInputProps, openFilePicker, apply } =
        useMarkdownInput({
            value,
            onChange,
            inputRef,
            maxLength,
            labels,
            onUploadImage,
            onPrimaryAction,
        });

    return (
        <div
            className="nl-markdown-editor"
            data-invalid={invalid || undefined}
            data-readonly={readOnly || undefined}
        >
            <div className="nl-markdown-editor__head">
                {/* 쓰기와 미리보기는 2단 탭이고 미리보기 탭은 전체 화면 창을 엽니다. */}
                <div
                    ref={tabList}
                    role="tablist"
                    aria-label={labels.tabs}
                    className="nl-tabs"
                >
                    {(["write", "preview"] as const).map((item) => (
                        <button
                            key={item}
                            type="button"
                            role="tab"
                            id={`${tabsId}-${item}`}
                            aria-selected={mode === item}
                            aria-controls={`${tabsId}-panel`}
                            aria-haspopup={
                                item === "preview" ? "dialog" : undefined
                            }
                            data-state={mode === item ? "active" : "inactive"}
                            className="nl-tabs__item nl-control"
                            onClick={() => setMode(item)}
                        >
                            {labels[item]}
                        </button>
                    ))}
                </div>
                {mode === "write" ? (
                    <div
                        role="toolbar"
                        aria-label={labels.tools}
                        aria-controls={id}
                        className="nl-markdown-editor__tools"
                    >
                        {/* 소제목은 단계가 둘이라 그 버튼의 작은 메뉴로 묶습니다. */}
                        <ActionMenu
                            label={labels.headings}
                            disabled={readOnly}
                            icon={<Heading className="nl-icon" aria-hidden />}
                            items={[
                                {
                                    label: labels.heading,
                                    onSelect: () => apply("heading"),
                                },
                                {
                                    label: labels.subheading,
                                    onSelect: () => apply("subheading"),
                                },
                            ]}
                        />
                        {TOOLBAR.map((tool) => (
                            <IconButton
                                key={tool}
                                label={labels[tool]}
                                disabled={readOnly}
                                // 버튼을 눌러도 입력칸 포커스와 고른 자리를 지킵니다.
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() => apply(tool)}
                            >
                                {TOOL_ICONS[tool]}
                            </IconButton>
                        ))}
                        {onUploadImage && labels.image ? (
                            <>
                                <IconButton
                                    label={labels.image}
                                    disabled={readOnly}
                                    onClick={openFilePicker}
                                >
                                    <ImagePlus
                                        className="nl-icon"
                                        aria-hidden
                                    />
                                </IconButton>
                                <input {...fileInputProps} />
                            </>
                        ) : null}
                    </div>
                ) : null}
            </div>
            <div
                id={`${tabsId}-panel`}
                role="tabpanel"
                aria-labelledby={`${tabsId}-${mode}`}
            >
                {/* 쓰기 칸은 미리보기 중에도 마운트해 둡니다. 폼 값, 선택 위치, 되돌리기 기록을 유지하기 위해서입니다. */}
                <textarea
                    {...textareaProps}
                    id={id}
                    name={name}
                    lang={lang}
                    value={value}
                    maxLength={maxLength}
                    readOnly={readOnly}
                    hidden={mode !== "write"}
                    aria-invalid={invalid || undefined}
                    aria-describedby={describedBy}
                    className="nl-markdown-editor__input"
                    onBlur={onBlur}
                />
            </div>
            {/* 미리보기는 전체 화면 창에 공개 화면을 그대로 보여 주므로 상자 안에서 글만 바뀌지 않습니다. */}
            <FullScreenDialog
                open={mode === "preview"}
                onOpenChange={(open) => setMode(open ? "preview" : "write")}
                title={labels.preview}
                footer={
                    <ActionButton onClick={() => setMode("write")}>
                        {labels.back}
                    </ActionButton>
                }
            >
                <div className="nl-markdown-editor__preview" lang={lang}>
                    {value.trim() ? (
                        renderPreview(value)
                    ) : (
                        <p className="nl-body-secondary nl-muted">
                            {labels.empty}
                        </p>
                    )}
                </div>
            </FullScreenDialog>
        </div>
    );
}
