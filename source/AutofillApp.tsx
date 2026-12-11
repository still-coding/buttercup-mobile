import React, { useEffect } from "react";
import { StatusBar, useColorScheme } from "react-native";
import * as eva from "@eva-design/eva";
import { EvaIconsPack } from "@ui-kitten/eva-icons";
import "./polyfill/textEncoding";
import { ApplicationProvider, IconRegistry } from "@ui-kitten/components";
import { AppNavigator } from "./components/navigation/autofill/AutofillHomeNavigator";
import { BusyStatus } from "./components/notifications/BusyStatus";
import { Toaster } from "./components/notifications/Toaster";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { registerAutofillSurface } from "./state/autofill";

export function AutofillApp() {
    const isDarkMode = useColorScheme() === "dark";
    // Drops the decrypted autofill entries when the autofill screen closes
    useEffect(() => registerAutofillSurface(), []);
    return (
        <ApplicationProvider {...eva} theme={isDarkMode ? eva.dark : eva.light}>
            <ErrorBoundary>
                <IconRegistry icons={EvaIconsPack} />
                <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />
                <AppNavigator eva={eva} />
                <>
                    <BusyStatus />
                    <Toaster />
                </>
            </ErrorBoundary>
        </ApplicationProvider>
    );
}
