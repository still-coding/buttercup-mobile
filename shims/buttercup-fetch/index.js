// The platform's own fetch: React Native and Node 22+ (Electron) both have it.
// Replaces @buttercup/fetch, whose Node build pulls in node-fetch 3 and with it
// the deprecated node-domexception (see the "overrides" in package.json).
const root = globalThis;
export const fetch = (...args) => root.fetch(...args);
export const Headers = root.Headers;
export const Request = root.Request;
export const Response = root.Response;
