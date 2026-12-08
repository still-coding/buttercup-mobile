import { useCallback, useEffect, useMemo, useState } from "react";
import { DropboxSignIn, getEmitter } from "../services/dropbox";

export function useDropboxToken(): DropboxSignIn | null {
    const [signIn, setSignIn] = useState<DropboxSignIn>(null);
    const emitter = useMemo(getEmitter, []);
    const onToken = useCallback((payload: DropboxSignIn) => {
        if (payload?.token) setSignIn(payload);
    }, []);
    useEffect(() => {
        emitter.on("token", onToken);
        return () => {
            emitter.off("token", onToken);
        };
    }, [emitter]);
    return signIn;
}
