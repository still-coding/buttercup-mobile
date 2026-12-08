// See package.json: the platform's own fetch in place of node-fetch 3
const root = globalThis;
const fetch = (...args) => root.fetch(...args);
export default fetch;
export { fetch };
export const Headers = root.Headers;
export const Request = root.Request;
export const Response = root.Response;
