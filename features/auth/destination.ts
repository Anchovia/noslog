import type { MessageKey } from "@/lib/i18n/messages";
import { stripLocaleFromPath } from "@/lib/i18n/routing";

const destinations: Record<string, MessageKey> = {
    music: "shell.music",
    rankings: "shell.rankings",
    tiers: "shell.tiers",
    bingo: "shell.bingo",
    exams: "shell.exams",
    arcades: "shell.arcades",
    gamecenter: "shell.arcades",
    bookmarklet: "shell.dataSync",
    settings: "settings.title",
    profile: "profile.fallbackTitle",
    authorize: "partner.consent.destination",
};

export function getAuthDestinationKey(path: string) {
    if (/^\/profile\/settings(?:\/|\?|$)/.test(stripLocaleFromPath(path)))
        return "settings.title";
    return destinations[stripLocaleFromPath(path).split(/[/?#]/)[1]];
}
