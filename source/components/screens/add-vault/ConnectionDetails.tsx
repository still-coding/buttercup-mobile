import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button, Card, Icon, Layout, Text } from "@ui-kitten/components";
import { useDropboxToken } from "../../../hooks/dropbox";
import {
    disableCurrentInterface,
    prepareDropboxInterface,
    prepareLocalFileInterface
} from "../../../services/fileBrowser";
import { startDropboxSignIn } from "../../../services/dropbox";
import { DatasourceConfig } from "../../../types";

interface ConnectionDetailsProps {
    onCanContinue: (canContinue: boolean, config: DatasourceConfig) => void;
    vaultType: string;
}

enum DropboxState {
    Connected = 2,
    Connecting = 1,
    Idle = 0
}

const styles = StyleSheet.create({
    noActionLayout: {
        width: "100%"
    },
    options: {
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        marginTop: 12,
        marginBottom: 26
    },
    status: {
        width: "100%",
        marginBottom: 16,
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "flex-start"
    },
    textBottomMargin: {
        marginBottom: 4
    }
});

export function ConnectionDetails(props: ConnectionDetailsProps) {
    const { vaultType } = props;
    if (vaultType === "dropbox") {
        return <DropboxConnection {...props} />;
    } else if (vaultType === "mobilelocalfile") {
        return <MobileLocalFileConnection {...props} />;
    }
    return null;
}

function DropboxConnection(props: ConnectionDetailsProps) {
    const { onCanContinue, vaultType } = props;
    const [status, setStatus] = useState<DropboxState>(DropboxState.Idle);
    const dropboxSignIn = useDropboxToken();
    const handleAuthorisation = useCallback(() => {
        disableCurrentInterface();
        setStatus(DropboxState.Connecting);
        startDropboxSignIn().catch(err => {
            console.error(err);
            setStatus(DropboxState.Idle);
        });
    }, []);
    useEffect(() => {
        if (dropboxSignIn) {
            setStatus(DropboxState.Connected);
            prepareDropboxInterface(dropboxSignIn.token);
            onCanContinue(true, {
                token: dropboxSignIn.token,
                refreshToken: dropboxSignIn.refreshToken,
                appKey: dropboxSignIn.appKey,
                type: vaultType
            });
        }
    }, [dropboxSignIn]);
    return (
        <>
            <Layout style={styles.status}>
                <Text category="h6">Status:</Text>
                {status === DropboxState.Idle && (
                    <Text category="s1" status="danger">
                        Not Connected
                    </Text>
                )}
                {status === DropboxState.Connecting && (
                    <Text category="s1" status="warning">
                        Connecting
                    </Text>
                )}
                {status === DropboxState.Connected && (
                    <Text category="s1" status="success">
                        Connected
                    </Text>
                )}
            </Layout>
            <Button
                accessoryRight={<Icon name="flash" />}
                disabled={status !== DropboxState.Idle}
                onPress={handleAuthorisation}
            >
                Connect Dropbox Account
            </Button>
        </>
    );
}

function MobileLocalFileConnection(props: ConnectionDetailsProps) {
    const { onCanContinue, vaultType } = props;
    useEffect(() => {
        prepareLocalFileInterface();
        onCanContinue(true, {
            type: vaultType
        });
    }, []);
    return (
        <>
            <Layout style={styles.noActionLayout}>
                <Card
                    header={props => (
                        <View {...props}>
                            <Text category="h6">Disclaimer</Text>
                            <Text category="c1">Beta Feature</Text>
                        </View>
                    )}
                    status="danger"
                >
                    <Text style={styles.textBottomMargin}>
                        This feature is in beta It should not be considered stable.
                    </Text>
                    <Text>
                        You store your vaults and data using this datasource entirely at your own
                        risk.
                    </Text>
                </Card>
            </Layout>
        </>
    );
}
