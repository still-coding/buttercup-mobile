import { Linking } from "react-native";
import { DropboxClientConfig } from "buttercup";
import { createDropboxAuthRequest, dropboxStateMatches, exchangeDropboxCode } from "buttercup";
import EventEmitter from "eventemitter3";

// Audit 2026-12-08, findings 4 and 10: Dropbox sign-in with this fork's own
// Dropbox app, PKCE (no client secret) and a refresh token. The redirect
// carries a one-time code, which is only accepted while a sign-in started
// here is pending with the same state, and only works with the verifier
// held in memory. Tokens never appear in a URL.
export const DROPBOX_APP_KEY = "kmempefq846k0u3";
const REDIRECT_URI = "buttercuppq://auth/dropbox";
const PENDING_LIFETIME = 10 * 60 * 1000;

// No compat mode: it puts the access token in the URL query (second re-check,
// S2). It only exists to avoid browser CORS preflights; React Native's fetch
// has no CORS, so the token goes in the Authorization header.
export const DROPBOX_CLIENT_CONFIG: DropboxClientConfig = {
    headers: {
        "Cache-Control": "no-cache, no-store, max-age=0"
    }
};

export interface DropboxSignIn {
    token: string;
    refreshToken: string;
    appKey: string;
}

interface PendingSignIn {
    state: string;
    codeVerifier: string;
    expires: number;
}

let __emitter: EventEmitter;
let __pending: PendingSignIn | null = null;

export function getEmitter(): EventEmitter {
    if (!__emitter) {
        __emitter = new EventEmitter();
    }
    return __emitter;
}

/** Open Dropbox's sign-in page; the result arrives as an emitter "token" event */
export async function startDropboxSignIn(): Promise<void> {
    const request = createDropboxAuthRequest({
        appKey: DROPBOX_APP_KEY,
        redirectUri: REDIRECT_URI
    });
    __pending = {
        state: request.state,
        codeVerifier: request.codeVerifier,
        expires: Date.now() + PENDING_LIFETIME
    };
    await Linking.openURL(request.url);
}

export function isDropboxRedirect(url: string): boolean {
    return url.toLowerCase().startsWith(REDIRECT_URI);
}

/** Handle buttercuppq://auth/dropbox?code=…&state=… */
export async function handleDropboxRedirect(url: string): Promise<void> {
    const pending = __pending;
    const query = new URLSearchParams(url.slice(url.indexOf("?") + 1).split("#")[0]);
    if (
        !pending ||
        pending.expires < Date.now() ||
        !dropboxStateMatches(pending.state, query.get("state"))
    ) {
        // Not a sign-in started here (or a stale one): ignore it
        throw new Error(
            "This Dropbox sign-in wasn't started here or has expired. Try connecting again."
        );
    }
    __pending = null;
    const code = query.get("code");
    if (!code) {
        throw new Error("Dropbox access was not granted");
    }
    const tokens = await exchangeDropboxCode({
        appKey: DROPBOX_APP_KEY,
        code,
        codeVerifier: pending.codeVerifier,
        redirectUri: REDIRECT_URI
    });
    if (!tokens.refreshToken) {
        throw new Error("Dropbox did not return a refresh token");
    }
    const signIn: DropboxSignIn = {
        token: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        appKey: DROPBOX_APP_KEY
    };
    getEmitter().emit("token", signIn);
}
