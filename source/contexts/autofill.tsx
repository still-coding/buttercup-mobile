import React, { useMemo } from "react";
import { ChildElements } from "../types";

interface IAutofillContext {
    autofillURLs: Array<string>;
    isAutofill: boolean;
    /** App that asked for autofill (name and package), from the autofill service */
    requestingApp: string | null;
}

interface AutofillProviderProps {
    autofillURLs?: Array<string>;
    children: ChildElements;
    isAutofill: boolean;
    requestingApp?: string | null;
}

export const AutofillContext = React.createContext<IAutofillContext>({} as IAutofillContext);

export function AutofillProvider(props: AutofillProviderProps) {
    const { autofillURLs = [], isAutofill, requestingApp = null } = props;
    const context: IAutofillContext = useMemo(
        () => ({
            autofillURLs,
            isAutofill,
            requestingApp
        }),
        [autofillURLs, isAutofill, requestingApp]
    );
    return <AutofillContext.Provider value={context}>{props.children}</AutofillContext.Provider>;
}
