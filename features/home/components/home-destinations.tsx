"use client";

import { MessageSquare, Settings } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import {
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import { productDestinations } from "@/components/layout/destinations";
import IntentLink from "@/components/ui/intent-link";
import LazyFeedbackDialog, {
    preloadFeedbackDialog,
} from "@/features/feedback/components/lazy-feedback-dialog";

const destinationOrder = [
    "/music",
    "/tiers",
    "/rankings",
    "/exams",
    "/bingo",
    "/gamecenter",
    "/bookmarklet",
];

export default function HomeDestinations({
    isAuthenticated,
}: {
    isAuthenticated: boolean;
}) {
    const t = useTranslations();
    const href = useLocalizedHref();
    const navigation = useRef<HTMLElement>(null);
    const feedbackTrigger = useRef<HTMLButtonElement>(null);
    const [feedbackOpen, setFeedbackOpen] = useState(false);

    useEffect(() => {
        const element = navigation.current;
        if (!element) return;
        let disposed = false;
        const fit = () => {
            if (disposed) return;
            for (const label of element.querySelectorAll<HTMLElement>(
                ".nl-home-tile__label"
            )) {
                label.dataset.fit = "control";
                if (label.scrollWidth <= label.clientWidth) continue;
                label.dataset.fit = "compact";
                if (label.scrollWidth > label.clientWidth)
                    label.dataset.fit = "wrap";
            }
        };
        const observer = new ResizeObserver(fit);
        observer.observe(element);
        void document.fonts.ready.then(fit);
        return () => {
            disposed = true;
            observer.disconnect();
        };
    }, [t]);

    return (
        <nav
            ref={navigation}
            className="nl-home-navigation"
            aria-label={t("home.destinations")}
        >
            <ul className="nl-home-destinations">
                {destinationOrder.map((destination) => {
                    const item = productDestinations.find(
                        (entry) => entry.href === destination
                    )!;
                    const Icon = item.icon;
                    const label =
                        destination === "/bookmarklet"
                            ? t("home.tileSync")
                            : t(item.labelKey);
                    return (
                        <li key={destination}>
                            <IntentLink
                                href={href(destination)}
                                className="nl-home-tile nl-control"
                            >
                                <Icon className="nl-icon" aria-hidden />
                                <span className="nl-home-tile__label">
                                    {label}
                                </span>
                            </IntentLink>
                        </li>
                    );
                })}
                <li>
                    <button
                        ref={feedbackTrigger}
                        type="button"
                        className="nl-home-tile nl-control"
                        aria-haspopup="dialog"
                        aria-expanded={feedbackOpen}
                        onPointerEnter={preloadFeedbackDialog}
                        onFocus={preloadFeedbackDialog}
                        onClick={() => setFeedbackOpen(true)}
                    >
                        <MessageSquare className="nl-icon" aria-hidden />
                        <span className="nl-home-tile__label">
                            {t("home.tileFeedback")}
                        </span>
                    </button>
                    <LazyFeedbackDialog
                        isAuthenticated={isAuthenticated}
                        open={feedbackOpen}
                        onOpenChange={setFeedbackOpen}
                        onCloseAutoFocus={(event) => {
                            event.preventDefault();
                            feedbackTrigger.current?.focus();
                        }}
                    />
                </li>
                <li className="nl-home-destinations__phone">
                    <IntentLink
                        href={href("/settings")}
                        className="nl-home-tile nl-control"
                    >
                        <Settings className="nl-icon" aria-hidden />
                        <span className="nl-home-tile__label">
                            {t("shell.settings")}
                        </span>
                    </IntentLink>
                </li>
            </ul>
        </nav>
    );
}
