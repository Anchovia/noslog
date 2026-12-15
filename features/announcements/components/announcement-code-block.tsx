"use client";

import { Check, Copy } from "lucide-react";
import { toast } from "sonner";

import ActionButton from "@/components/ui/action-button";
import useCopied from "@/lib/hooks/use-copied";

export default function AnnouncementCodeBlock({
    language,
    code,
    labels,
}: {
    language: string | null;
    code: string;
    // LocaleProvider 없이 렌더되는 곳(테스트)에서도 그려지게 서버가 문구를 넘깁니다.
    labels: { copy: string; copied: string; failed: string };
}) {
    const [copied, markCopied] = useCopied();
    return (
        <div className="nl-code-block">
            <div className="nl-code-block__head">
                <span className="nl-caption nl-code-block__language">
                    {language?.toUpperCase()}
                </span>
                <ActionButton
                    variant="ghost"
                    size="icon-sm"
                    aria-label={copied ? labels.copied : labels.copy}
                    onClick={() => {
                        void navigator.clipboard
                            .writeText(code)
                            .then(markCopied, () => toast.error(labels.failed));
                    }}
                >
                    {copied ? (
                        <Check className="nl-icon-small" aria-hidden />
                    ) : (
                        <Copy className="nl-icon-small" aria-hidden />
                    )}
                </ActionButton>
            </div>
            <pre>
                <code className={language ? `language-${language}` : undefined}>
                    {code}
                </code>
            </pre>
        </div>
    );
}
