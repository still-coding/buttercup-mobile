import React from "react";
import { NavigationContainer } from "@react-navigation/native";
import { ThemedSafeArea } from "../../layout/ThemedSafeArea";
import { createStackNavigator } from "@react-navigation/stack";
import { AutofillHomeScreen } from "../../screens/autofill/AutofillHomeScreen";
import { AutofillItemsScreen } from "../../screens/autofill/AutofillItemsScreen";

const { Navigator, Screen } = createStackNavigator();

const HomeNavigator = () => (
    <Navigator id="AutofillHome" screenOptions={{ headerShown: false }}>
        <Screen name="Home" component={AutofillHomeScreen} />
        <Screen name="Items" component={AutofillItemsScreen} />
    </Navigator>
);

export function AppNavigator({ eva }) {
    return (
        <NavigationContainer>
            <ThemedSafeArea>
                <HomeNavigator />
            </ThemedSafeArea>
        </NavigationContainer>
    );
}
