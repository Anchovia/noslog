"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";

import {
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import Button from "@/components/ui/button";
import ButtonLink from "@/components/ui/button-link";
import Disclosure from "@/components/ui/disclosure";
import ModalDialog from "@/components/ui/modal-dialog";
import { StatusMessage } from "@/components/ui/status-message";
import { NOSTALGIA_PLAY_DATA_URL } from "@/features/sync/official-url";

const subscribeMotion = (notify: () => void) => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    query.addEventListener("change", notify);
    return () => query.removeEventListener("change", notify);
};
const reducedSnapshot = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const serverReducedSnapshot = () => true;

// 기기별 안내 펼침은 처음 붙을 때 한 번만 폭으로 열고, 그 뒤 폭이 바뀌어도 사용자가 누른 상태를 건드리지 않습니다.
const openForDesktop = (node: HTMLDetailsElement | null) => {
    if (node) node.open = window.matchMedia("(min-width: 1056px)").matches;
};
const openForMobile = (node: HTMLDetailsElement | null) => {
    if (node) node.open = !window.matchMedia("(min-width: 1056px)").matches;
};

function GuideMedia({
    src,
    label,
    width,
    height,
}: {
    src: string;
    label: string;
    width: number;
    height: number;
}) {
    const [open, setOpen] = useState(false);
    const reduced = useSyncExternalStore(
        subscribeMotion,
        reducedSnapshot,
        serverReducedSnapshot
    );
    return (
        <ModalDialog
            open={open}
            onOpenChange={setOpen}
            title={label}
            size="large"
            trigger={
                <button
                    type="button"
                    className="nl-sync-media"
                    style={{ aspectRatio: `${width} / ${height}` }}
                    aria-label={label}
                >
                    {reduced ? (
                        <span className="nl-body-secondary">{label}</span>
                    ) : (
                        <Image
                            src={src}
                            alt=""
                            width={width}
                            height={height}
                            unoptimized
                        />
                    )}
                </button>
            }
        >
            {open ? (
                <Image
                    src={src}
                    alt={label}
                    width={width}
                    height={height}
                    unoptimized
                    className="nl-sync-media-expanded"
                />
            ) : null}
        </ModalDialog>
    );
}

export default function SyncSetup({
    bookmarklet,
    onOfficial,
    showHeading = true,
}: {
    bookmarklet: string | null;
    onOfficial?: () => void;
    showHeading?: boolean;
}) {
    const t = useTranslations();
    const href = useLocalizedHref();
    const StepHeading = showHeading ? "h3" : "h2";
    const anchor = useRef<HTMLAnchorElement>(null);
    const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">(
        "idle"
    );
    useEffect(() => {
        if (bookmarklet) anchor.current?.setAttribute("href", bookmarklet);
    }, [bookmarklet]);
    // 복사됨 표시는 2초 뒤 원래 글자로 돌아옵니다(버튼 부품 규칙이며 프로필, 서열표 내보내기와 같은 시간입니다)
    useEffect(() => {
        if (copyState !== "copied") return;
        const timer = window.setTimeout(() => setCopyState("idle"), 2000);
        return () => window.clearTimeout(timer);
    }, [copyState]);
    // 메인 버튼은 드래그 대상이라 라벨을 바꾸지 않고(드래그하면 북마크 이름이 됩니다) 토스트로 알립니다.
    async function copy(announce = false) {
        if (!bookmarklet) return;
        try {
            await navigator.clipboard.writeText(bookmarklet);
            setCopyState("copied");
            if (announce) toast.success(t("common.copied"));
        } catch {
            setCopyState("failed");
            if (announce) toast.error(t("common.retryLater"));
        }
    }
    return (
        <div className="nl-stack">
            {showHeading ? (
                <header className="nl-sync-guide-intro">
                    <h2
                        className="nl-section-title"
                        id="sync-guide"
                        tabIndex={-1}
                    >
                        {t("sync.guideTitle")}
                    </h2>
                    <p className="nl-body-secondary nl-muted">
                        {t("sync.guideIntro")}
                    </p>
                </header>
            ) : null}
            <ol className="nl-stack">
                <li className="nl-sync-guide-step">
                    <span
                        className="nl-sync-step__number nl-caption"
                        aria-hidden
                    >
                        1
                    </span>
                    <section className="nl-sync-setup">
                        <div className="nl-sync-step-heading">
                            <StepHeading
                                className="nl-component-title"
                                id="sync-install"
                                tabIndex={-1}
                            >
                                {t("sync.step.install")}
                            </StepHeading>
                        </div>
                        <div className="nl-sync-install-card">
                            <div className="nl-sync-install-card__target">
                                {bookmarklet ? (
                                    <ButtonLink
                                        ref={anchor}
                                        onClick={(event) => {
                                            event.preventDefault();
                                            void copy(true);
                                        }}
                                        draggable
                                        plain
                                        variant="secondary"
                                        className="nl-sync-step-action"
                                    >
                                        {t("sync.bookmarklet")}
                                    </ButtonLink>
                                ) : (
                                    <ButtonLink
                                        href={href(
                                            "/login?returnTo=/bookmarklet"
                                        )}
                                        className="nl-sync-step-action"
                                    >
                                        {t("common.login")}
                                    </ButtonLink>
                                )}
                            </div>
                            {bookmarklet ? (
                                <p className="nl-body-secondary nl-muted">
                                    {t("sync.drag")}
                                </p>
                            ) : null}
                        </div>
                        <Disclosure
                            title={t("sync.desktopGuide")}
                            className="nl-sync-guide-detail"
                            compact
                            row
                            ref={openForDesktop}
                        >
                            <GuideMedia
                                src="/images/guides/bookmarklet-install.gif"
                                label={t("sync.installDesktopAlt")}
                                width={640}
                                height={360}
                            />
                        </Disclosure>
                        <Disclosure
                            title={t("sync.mobileGuide")}
                            className="nl-sync-mobile-guide nl-sync-guide-detail"
                            compact
                            row
                            ref={openForMobile}
                        >
                            <div className="nl-stack">
                                <p className="nl-control">
                                    {t("sync.mobileAdd")}
                                </p>
                                <GuideMedia
                                    src="/images/guides/mobile-bookmark-add.gif"
                                    label={t("sync.mobileAddAlt")}
                                    width={332}
                                    height={430}
                                />
                                <p className="nl-control">
                                    {t("sync.mobileEdit")}
                                </p>
                                <Button
                                    variant="secondary"
                                    disabled={!bookmarklet}
                                    onClick={() => void copy()}
                                >
                                    {t(
                                        copyState === "copied"
                                            ? "common.copied"
                                            : "sync.copyAddress"
                                    )}
                                </Button>
                                {copyState === "failed" ? (
                                    <StatusMessage
                                        severity="danger"
                                        role="alert"
                                        title={t("common.retryLater")}
                                    />
                                ) : null}
                                {copyState === "copied" ? (
                                    <span className="sr-only" role="status">
                                        {t("common.copied")}
                                    </span>
                                ) : null}
                                <GuideMedia
                                    src="/images/guides/mobile-bookmark-edit.gif"
                                    label={t("sync.mobileEditAlt")}
                                    width={332}
                                    height={669}
                                />
                            </div>
                        </Disclosure>
                    </section>
                </li>
                <li className="nl-sync-guide-step">
                    <span
                        className="nl-sync-step__number nl-caption"
                        aria-hidden
                    >
                        2
                    </span>
                    <section className="nl-sync-setup">
                        <StepHeading
                            className="nl-component-title"
                            id="sync-login"
                            tabIndex={-1}
                        >
                            {t("sync.loginStep")}
                        </StepHeading>
                        <p className="nl-body-secondary nl-muted">
                            {t("sync.loginInstruction")}
                        </p>
                        <ButtonLink
                            plain
                            variant="secondary"
                            className="nl-sync-step-action"
                            href={NOSTALGIA_PLAY_DATA_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={onOfficial}
                        >
                            {t("sync.openOfficial")}
                        </ButtonLink>
                        <Disclosure
                            title={t("sync.pegateLoginAlt")}
                            className="nl-sync-guide-detail"
                            compact
                            row
                            open
                        >
                            <GuideMedia
                                src="/images/guides/nostalgia-login.gif"
                                label={t("sync.pegateLoginAlt")}
                                width={1280}
                                height={720}
                            />
                        </Disclosure>
                    </section>
                </li>
                <li className="nl-sync-guide-step">
                    <span
                        className="nl-sync-step__number nl-caption"
                        aria-hidden
                    >
                        3
                    </span>
                    <section className="nl-sync-setup">
                        <StepHeading
                            className="nl-component-title"
                            id="sync-run"
                            tabIndex={-1}
                        >
                            {t("sync.step.run")}
                        </StepHeading>
                        <p className="nl-body">
                            {t("sync.runInstruction", {
                                bookmarklet: t("sync.bookmarklet"),
                            })}
                        </p>
                        <p className="nl-body">{t("sync.mobileRun")}</p>
                        <p className="nl-body-secondary nl-muted">
                            {t("sync.returnInstruction")}
                        </p>
                        <Disclosure
                            title={t("sync.runBookmarkletAlt")}
                            className="nl-sync-guide-detail"
                            compact
                            row
                            open
                        >
                            <GuideMedia
                                src="/images/guides/noslog-sync.gif"
                                label={t("sync.runBookmarkletAlt")}
                                width={1280}
                                height={720}
                            />
                        </Disclosure>
                    </section>
                </li>
            </ol>
        </div>
    );
}
