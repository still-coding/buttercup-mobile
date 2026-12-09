import { Linking } from "react-native";
import { handleDropboxRedirect, isDropboxRedirect } from "./dropbox";
import { notifyError, notifySuccess } from "../library/notifications";
import { addPendingOTP } from "./otpAll";

const URI_PROTO_OTPAUTH = "otpauth://";

async function handleURLChange(url: string) {
    if (!url) return;
    const lowerURL = url.toLowerCase();
    if (isDropboxRedirect(url)) {
        try {
            await handleDropboxRedirect(url);
        } catch (err) {
            notifyError("Dropbox sign-in failed", err.message);
        }
    } else if (lowerURL.indexOf(URI_PROTO_OTPAUTH) === 0) {
        const stored = await addPendingOTP(url);
        if (stored) {
            notifySuccess("OTP Payload Received", "Edit an entry to save it.");
        }
    } else {
        notifyError("Unrecognised URI", "ButtercuPQ received an unrecognised URI request.");
    }
}

export async function initialise() {
    const initialURL = await Linking.getInitialURL();
    if (initialURL) {
        await handleURLChange(initialURL);
    }
    const urlChangeHandler = async ({ url }: { url: string }) => {
        await handleURLChange(url);
    };
    Linking.addEventListener("url", urlChangeHandler);
}
