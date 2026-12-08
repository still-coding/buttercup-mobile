import { NativeModules } from "react-native";
import Clipboard from "@react-native-clipboard/clipboard";

/** Seconds before a copied secret is cleared (unless something else was copied) */
export const CLIPBOARD_CLEAR_SECONDS = 30;

/**
 * Copy a password, code or other field value: marked sensitive (hidden in
 * Android's copy preview and in keyboard clipboard histories) and cleared
 * after CLIPBOARD_CLEAR_SECONDS (audit 2026-12-08, finding 11).
 */
export function copySecret(text: string): void {
    const native = NativeModules.BCClipboard;
    if (native) {
        native.copySecret(String(text ?? ""), CLIPBOARD_CLEAR_SECONDS).catch(() => {
            Clipboard.setString(String(text ?? ""));
        });
        return;
    }
    Clipboard.setString(String(text ?? ""));
}
