import { cache } from "react";

import { loadSession } from "./session";

export const getSessionUser = cache(async () => {
    const { session, user } = await loadSession();

    if (user?.role === "admin" && session.discordMfaEnabled !== true) {
        return { session, user: { ...user, role: "user" as const } };
    }

    return { session, user };
});

export async function getUser() {
    const { user } = await getSessionUser();
    return user;
}
