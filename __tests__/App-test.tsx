/**
 * @format
 */

import "react-native";
import React from "react";
// Note: import explicitly to use the types shipped with jest.
import { it } from "@jest/globals";
// Note: test renderer must be required after react-native.
import renderer, { act } from "react-test-renderer";
import { App } from "../source/App";

it("renders correctly", async () => {
    let tree: renderer.ReactTestRenderer;
    await act(async () => {
        tree = renderer.create(<App />);
    });
    expect(tree!.toJSON()).toBeTruthy();
    await act(async () => tree!.unmount());
});
