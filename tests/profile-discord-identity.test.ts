import { describe, expect, it } from "vitest";

import { formatDiscordIdentity } from "@/features/profile/profile-utils";

describe("formatDiscordIdentity", () => {
    it("joins nickname and tag", () => {
        expect(formatDiscordIdentity("병훈", "hoonie71")).toBe(
            "병훈 @hoonie71"
        );
    });
    it("shows only the tag without a distinct nickname", () => {
        expect(formatDiscordIdentity(null, "hoonie71")).toBe("@hoonie71");
        expect(formatDiscordIdentity("hoonie71", "hoonie71")).toBe("@hoonie71");
    });
});
