import React, { useCallback, useMemo } from "react";
import { AppStateStatus } from "react-native";
import { gestureHandlerRootHOC } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useSingleState } from "react-obstate";
import { StandardApp } from "./StandardApp";
import { AutofillApp } from "./AutofillApp";
import { AutofillProvider } from "./contexts/autofill";
import { VaultProvider } from "./contexts/vault";
import { useAppStateDebouncedCallback } from "./hooks/app";
import { navigate } from "./state/navigation";
import { VAULT } from "./state/vault";

interface AppProps {
    isContextAutoFill?: number;
    serviceIdentifiers?: Array<string>;
    requestingApp?: string;
}

function _App(props: AppProps = {}) {
    const isAutofill: boolean = useMemo(
        () => [1, true].indexOf(props.isContextAutoFill) > -1,
        [props]
    );
    const [currentSource] = useSingleState(VAULT, "currentSource");
    const handleCoverScreen = useCallback(
        (appState: AppStateStatus) => {
            if (isAutofill) return;
            if (appState === "inactive" || appState === "background") {
                // React Navigation 7 no longer navigates into child navigators from the root
                navigate("Main", { screen: "Cover" });
            }
        },
        [isAutofill]
    );
    useAppStateDebouncedCallback(handleCoverScreen);
    return (
        <SafeAreaProvider>
            <VaultProvider sourceID={currentSource}>
                <AutofillProvider
                    autofillURLs={props.serviceIdentifiers || []}
                    requestingApp={props.requestingApp || null}
                    isAutofill={isAutofill}
                >
                    {(isAutofill && <AutofillApp />) || <StandardApp />}
                </AutofillProvider>
            </VaultProvider>
        </SafeAreaProvider>
    );
}

export const App = gestureHandlerRootHOC(_App);
