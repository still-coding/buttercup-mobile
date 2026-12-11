import { createStateObject } from "obstate";
import { VaultSourceID } from "buttercup";
import { IntermediateEntry } from "../types";

// Autofill runs as a second surface of the app's single React instance, so
// this state lives next to the main app's: keep it apart from VAULT and drop
// the decrypted entries as soon as autofill closes.
export const AUTOFILL = createStateObject<{
    currentSource: VaultSourceID | null;
    entries: Record<VaultSourceID, Array<IntermediateEntry>>;
}>({
    currentSource: null,
    entries: {}
});

let __autofillSurfaces = 0;

export function clearAutofillState(sourceID: VaultSourceID | null = null) {
    if (sourceID) {
        if (!AUTOFILL.entries[sourceID]) return;
        const { [sourceID]: _dropped, ...rest } = AUTOFILL.entries;
        AUTOFILL.entries = rest;
        return;
    }
    AUTOFILL.entries = {};
    AUTOFILL.currentSource = null;
}

/** Whether an autofill surface is mounted (AutoFillActivity is open) */
export function isAutofillSurfaceMounted(): boolean {
    return __autofillSurfaces > 0;
}

/** Call when the autofill surface mounts; returns the unmount handler */
export function registerAutofillSurface(): () => void {
    __autofillSurfaces += 1;
    return () => {
        __autofillSurfaces = Math.max(0, __autofillSurfaces - 1);
        if (__autofillSurfaces === 0) clearAutofillState();
    };
}
