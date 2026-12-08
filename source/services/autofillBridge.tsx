import { EntryID, VaultSourceID } from "buttercup";
import { NativeModules } from "react-native";
import { IntermediateEntry, StoredAutofillEntries } from "../types";

export interface AutofillBridgeInterface {
    DEVICE_SUPPORTS_AUTOFILL: boolean;
    getAutoFillSystemStatus: () => Promise<boolean>;
    openAutoFillSystemSettings: () => Promise<void>;
    cancelAutoFill: () => Promise<void>;
    completeAutoFill: (username: string, password: string, entryPath: string) => Promise<void>;
    getAutoFillEnabledSources: () => Promise<Array<VaultSourceID>>;
    /** Per vault: { sealed: base64 iocane/3 container } (earlier versions: plain entries) */
    getEntriesForSourceID: (sourceID: VaultSourceID) => Promise<Record<string, any>>;
    removeEntriesForSourceID: (sourceID: VaultSourceID) => Promise<void>;
    updateEntriesForSourceID: (
        sourceID: VaultSourceID,
        entries: { sealed: string }
    ) => Promise<void>;
}

const { AutoFillBridge } = NativeModules as { AutoFillBridge: AutofillBridgeInterface };

export { AutoFillBridge };
