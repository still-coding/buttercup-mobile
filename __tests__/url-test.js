import { domainsMatch, extractDomain } from "../source/library/url";

// Audit 2026-12-08, finding 2: which saved logins a site is offered
describe("extractDomain", () => {
    it("returns the host only", () => {
        expect(extractDomain("https://www.PayPal.com:443/login?x=1#y")).toBe("www.paypal.com");
        expect(extractDomain("paypal.com/login")).toBe("paypal.com");
        expect(extractDomain("paypal.com.")).toBe("paypal.com");
        expect(extractDomain("android://com.example.app")).toBe("com.example.app");
    });

    it("ignores user info, so the real host decides", () => {
        expect(extractDomain("https://paypal.com@evil.com/")).toBe("evil.com");
        expect(extractDomain("https://user:pw@paypal.com/")).toBe("paypal.com");
    });
});

describe("domainsMatch", () => {
    it("matches the same site and its subdomains", () => {
        expect(domainsMatch("https://paypal.com/login", "paypal.com")).toBe(true);
        expect(domainsMatch("paypal.com", "www.paypal.com")).toBe(true);
        expect(domainsMatch("https://accounts.example.org", "example.org")).toBe(true);
    });

    it("refuses lookalikes and plain suffixes", () => {
        expect(domainsMatch("https://www.paypal.com/login", "ypal.com")).toBe(false);
        expect(domainsMatch("paypal.com", "evilpaypal.com")).toBe(false);
        expect(domainsMatch("paypal.com", "paypal.com.evil.com")).toBe(false);
        expect(domainsMatch("https://paypal.com@evil.com", "paypal.com")).toBe(false);
        expect(domainsMatch("com", "paypal.com")).toBe(false);
        expect(domainsMatch("", "paypal.com")).toBe(false);
    });
});
