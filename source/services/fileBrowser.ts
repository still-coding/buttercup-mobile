import { DropboxClient } from "@buttercup/dropbox-client";
import { DropboxInterface, FileSystemInterface } from "@buttercup/file-interface";
import { LocalFileSystemInterface } from "../library/datasource/LocalFileInterface";
import { DROPBOX_CLIENT_CONFIG } from "./dropbox";

let __interface: FileSystemInterface = null;

export function disableCurrentInterface() {
    __interface = null;
}

export function getCurrentInterface(): FileSystemInterface {
    return __interface;
}

export async function prepareDropboxInterface(token: string): Promise<void> {
    const dropboxClient = new DropboxClient(token, { ...DROPBOX_CLIENT_CONFIG });
    __interface = new DropboxInterface({
        dropboxClient
    });
}

export async function prepareLocalFileInterface(): Promise<void> {
    __interface = new LocalFileSystemInterface({});
}
