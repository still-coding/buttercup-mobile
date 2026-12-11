import { AppState } from "react-native";
import { AUTOFILL, clearAutofillState, registerAutofillSurface } from "../source/state/autofill";

// Security review 2026-12-11, findings 3 and 4: autofill shares the app's
// React instance, so its state must not leak into the main app.

describe("autofill state", () => {
    beforeEach(() => clearAutofillState());

    it("drops decrypted entries when the autofill surface unmounts", () => {
        const unregister = registerAutofillSurface();
        AUTOFILL.currentSource = "vault-1";
        AUTOFILL.entries = { "vault-1": [{ username: "u", password: "p" } as any] };
        unregister();
        expect(AUTOFILL.entries).toEqual({});
        expect(AUTOFILL.currentSource).toBeNull();
    });

    it("drops one vault's entries on lock", () => {
        AUTOFILL.entries = { a: [] as any, b: [] as any };
        clearAutofillState("a");
        expect(Object.keys(AUTOFILL.entries)).toEqual(["b"]);
    });
});

describe("inactivity clock", () => {
    let listener: (state: string) => void;
    let now = 0;

    beforeEach(() => {
        jest.resetModules();
        jest.spyOn(Date, "now").mockImplementation(() => now);
        jest.spyOn(AppState, "addEventListener").mockImplementation((_e, cb: any) => {
            listener = cb;
            return { remove: () => {} } as any;
        });
        (AppState as any).currentState = "active";
    });

    afterEach(() => jest.restoreAllMocks());

    it("does not restart when autofill opens and closes", () => {
        const activity = require("../source/services/activity");
        const autofill = require("../source/state/autofill");
        const seen: Array<number> = [];
        activity.initialise();
        activity.registerActivityCallback((ms: number) => seen.push(ms));
        // Main app goes to the background at t=0
        now = 0;
        listener("background");
        // Autofill opens at t=4 min and closes (still mounted) at t=4.5 min
        const unregister = autofill.registerAutofillSurface();
        now = 240_000;
        listener("active");
        now = 270_000;
        listener("background");
        unregister();
        // User returns to the main app at t=6 min: 6 minutes of inactivity
        now = 360_000;
        listener("active");
        expect(seen).toEqual([240_000, 360_000]);
    });
});
