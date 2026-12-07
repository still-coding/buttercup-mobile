/**
 * @format
 */

// Must come first: crypto.getRandomValues for iocane/3 (Hermes has no Web Crypto)
import "react-native-get-random-values";
import "./shim";

import { AppRegistry } from "react-native";
import { App } from "./source/App";
import "react-native-gesture-handler";
import { name as appName } from "./app.json";

AppRegistry.registerComponent(appName, () => App);
