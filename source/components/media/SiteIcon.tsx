import React from "react";
import { Image, StyleSheet, View } from "react-native";
import { DEFAULT_ENTRY_TYPE, EntryType } from "buttercup";

import ICON_LOGIN from "../../../resources/images/icons/login.png";
import ICON_WEBSITE from "../../../resources/images/icons/website.png";
import ICON_NOTE from "../../../resources/images/icons/note.png";
import ICON_SSH from "../../../resources/images/icons/ssh.png";
import ICON_CREDITCARD from "../../../resources/images/icons/credit-card.png";

interface SiteIconProps {
    size: number;
    type: EntryType;
}

const ICON_TYPES = {
    [EntryType.Login]: ICON_LOGIN,
    [EntryType.Website]: ICON_WEBSITE,
    [EntryType.SSHKey]: ICON_SSH,
    [EntryType.Note]: ICON_NOTE,
    [EntryType.CreditCard]: ICON_CREDITCARD
};

const styles = StyleSheet.create({
    imageContainer: {
        overflow: "hidden"
    }
});

export function SiteIcon(props: SiteIconProps) {
    const { size, type = DEFAULT_ENTRY_TYPE } = props;
    return (
        <View style={styles.imageContainer}>
            <Image
                style={{
                    height: size,
                    width: size
                }}
                source={ICON_TYPES[type]}
            />
        </View>
    );
}
