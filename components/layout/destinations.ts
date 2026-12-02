import type { LucideIcon } from "lucide-react";
import {
    GraduationCap,
    Grid3X3,
    Layers,
    MapPin,
    Music,
    RefreshCw,
    Trophy,
} from "lucide-react";

import type { MessageKey } from "@/lib/i18n/messages";

export const productDestinations = [
    { href: "/music", labelKey: "shell.music", icon: Music },
    { href: "/rankings", labelKey: "shell.rankings", icon: Trophy },
    { href: "/tiers", labelKey: "shell.tiers", icon: Layers },
    { href: "/bingo", labelKey: "shell.bingo", icon: Grid3X3 },
    { href: "/exams", labelKey: "shell.exams", icon: GraduationCap },
    { href: "/gamecenter", labelKey: "shell.arcades", icon: MapPin },
    { href: "/bookmarklet", labelKey: "shell.dataSync", icon: RefreshCw },
] satisfies { href: string; labelKey: MessageKey; icon: LucideIcon }[];

export function isDestinationActive(pathname: string, href: string) {
    return pathname === href || pathname.startsWith(`${href}/`);
}
