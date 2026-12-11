import React, { useEffect, useState } from "react";
import { Keyboard, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { withStyles } from "@ui-kitten/components";

// Edge to edge, Android no longer shrinks the window for the keyboard
// (windowSoftInputMode="adjustResize" has no effect): track its height.
function useKeyboardHeight(): number {
    const [height, setHeight] = useState(0);
    useEffect(() => {
        const show = Keyboard.addListener("keyboardDidShow", e =>
            setHeight(e.endCoordinates.height)
        );
        const hide = Keyboard.addListener("keyboardDidHide", () => setHeight(0));
        return () => {
            show.remove();
            hide.remove();
        };
    }, []);
    return height;
}

// Android draws the app edge to edge (behind the status and navigation bars).
// Keep the content inside the system bars and above the keyboard, and paint
// the bar areas with the theme background.
function _ThemedSafeArea({ eva, children }) {
    const insets = useSafeAreaInsets();
    const keyboardHeight = useKeyboardHeight();
    const backgroundColor = eva.theme["background-basic-color-1"];
    return (
        <View style={{ flex: 1, backgroundColor }}>
            <View style={{ height: insets.top, backgroundColor }} />
            <View style={{ flex: 1, paddingLeft: insets.left, paddingRight: insets.right }}>
                {children}
            </View>
            <View style={{ height: Math.max(insets.bottom, keyboardHeight), backgroundColor }} />
        </View>
    );
}

export const ThemedSafeArea = withStyles(_ThemedSafeArea);
