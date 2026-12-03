"use client";

import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { logoutAccount } from "@/app/(site)/settings/account-actions";
import {
    useLocalizedHref,
    useTranslations,
} from "@/components/i18n/locale-provider";
import { announceSessionEnded } from "@/lib/session-broadcast";

export default function SettingsLogoutItem({
    logoutAction = logoutAccount,
}: {
    logoutAction?: typeof logoutAccount;
}) {
    const t = useTranslations();
    const href = useLocalizedHref();
    const cache = useQueryClient();
    const busyRef = useRef(false);
    const [busy, setBusy] = useState(false);

    async function logOut() {
        if (busyRef.current) return;
        busyRef.current = true;
        setBusy(true);
        try {
            await logoutAction();
            cache.clear();
            announceSessionEnded();
            window.location.assign(
                new URL(
                    `${href("/")}?accountStatus=logged-out`,
                    window.location.origin
                ).href
            );
        } catch {
            toast.error(t("settings.logoutError"));
            busyRef.current = false;
            setBusy(false);
        }
    }

    return (
        <>
            <hr className="nl-settings__nav-divider" />
            <button
                type="button"
                className="nl-settings__category nl-settings__logout"
                disabled={busy}
                onClick={() => void logOut()}
            >
                <LogOut className="nl-icon nl-settings__icon" aria-hidden />
                <span>
                    <span className="nl-entity-title nl-settings__name">
                        {t("profile.logout")}
                    </span>
                    <span className="nl-settings__name--wide nl-control">
                        {t("profile.logout")}
                    </span>
                </span>
            </button>
        </>
    );
}
