"use server";

import {
    deleteOwnEvent as deleteOwnEventService,
    discardEventBanner as discardEventBannerService,
    EVENT_WRITING_OPEN,
    requestEventBannerUpload as requestEventBannerUploadService,
    requestEventImageUpload as requestEventImageUploadService,
    saveEvent as saveEventService,
} from "@/features/events/server/event-service";

function assertWritingOpen() {
    if (!EVENT_WRITING_OPEN) throw new Error("event writing is closed");
}

export async function saveEvent(formData: FormData) {
    assertWritingOpen();
    return saveEventService(formData);
}

export async function requestEventBannerUpload(
    contentType: string,
    locale?: string
) {
    assertWritingOpen();
    return requestEventBannerUploadService(contentType, locale);
}

export async function discardEventBanner(url: string) {
    assertWritingOpen();
    return discardEventBannerService(url);
}

export async function deleteOwnEvent(id: number, locale?: string) {
    assertWritingOpen();
    return deleteOwnEventService(id, locale);
}

export async function requestEventImageUpload(
    contentType: string,
    locale?: string
) {
    assertWritingOpen();
    return requestEventImageUploadService(contentType, locale);
}
