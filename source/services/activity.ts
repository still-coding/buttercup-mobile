import { AppState, AppStateStatus } from "react-native";
import { isAutofillSurfaceMounted } from "../state/autofill";

type ActivityCallback = (inactivity: number) => void;

const __activityCallbacks: Array<ActivityCallback> = [];

function handleActivity(duration: number) {
    __activityCallbacks.forEach(cb => {
        cb(duration);
    });
}

export function initialise() {
    let currentState: AppStateStatus = AppState.currentState,
        lastChangeTime: number = Date.now();
    AppState.addEventListener("change", nextAppState => {
        if (
            (currentState === "inactive" || currentState === "background") &&
            nextAppState === "active"
        ) {
            handleActivity(Date.now() - lastChangeTime);
        }
        // The app's inactivity clock starts when the main app leaves the
        // foreground. Autofill (a second surface of the same React instance)
        // opening and closing must not restart it, or autofill use would
        // keep the main app's vaults unlocked. When autofill hands back to the
        // other app it is still mounted (Android pauses before it destroys).
        if (nextAppState !== "active" && !isAutofillSurfaceMounted()) {
            lastChangeTime = Date.now();
        }
        currentState = nextAppState;
    });
}

export function registerActivityCallback(callback: ActivityCallback): () => void {
    __activityCallbacks.push(callback);
    return () => {
        const ind = __activityCallbacks.indexOf(callback);
        if (ind >= 0) {
            __activityCallbacks.splice(ind, 1);
        }
    };
}
