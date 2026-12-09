/**
 * Host name of a URL (or of a bare "example.com/path"), lower case, without
 * port, user info or trailing dot. Audit 2026-12-08, finding 2: the old
 * version kept "user@" parts, so "https://paypal.com@evil.com" read as
 * PayPal.
 */
export function extractDomain(str: string): string {
    let rest = String(str || "").trim();
    const scheme = rest.match(/^[a-z][a-z0-9+.-]*:\/\//i);
    if (scheme) rest = rest.slice(scheme[0].length);
    let authority = rest.split(/[\/?#]/)[0];
    const at = authority.lastIndexOf("@");
    if (at >= 0) authority = authority.slice(at + 1);
    let host = authority.startsWith("[")
        ? authority.slice(0, authority.indexOf("]") + 1)
        : authority.split(":")[0];
    host = host.toLowerCase();
    while (host.endsWith(".")) host = host.slice(0, -1);
    return host;
}

/**
 * Does a saved login's host belong to the site asking for a login? Equal
 * hosts, or one a subdomain of the other ("www.paypal.com" and
 * "paypal.com"). Never a plain suffix: "evilpaypal.com" is not PayPal.
 */
export function domainsMatch(domain1: string, domain2: string): boolean {
    const a = extractDomain(domain1);
    const b = extractDomain(domain2);
    if (!a || !b) return false;
    if (a === b) return true;
    const [shorter, longer] = a.length < b.length ? [a, b] : [b, a];
    // A bare top-level name ("com") never matches everything below it
    if (!shorter.includes(".")) return false;
    return longer.endsWith(`.${shorter}`);
}
