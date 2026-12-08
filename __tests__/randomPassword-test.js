const { webcrypto } = require("crypto");
const { randomPassword } = require("../source/library/randomPassword");

const rng = array => webcrypto.getRandomValues(array);

test("only uses the given characters, at the requested length", () => {
    const pw = randomPassword("abc", 500, rng);
    expect(pw).toHaveLength(500);
    expect(pw).toMatch(/^[abc]+$/);
});

test("never runs past the alphabet, even for the largest random value", () => {
    // The old code turned 0xffffffff into index chars.length ("undefined")
    const allMax = array => array.fill(0xffffffff);
    let calls = 0;
    const mostlyMax = array => {
        calls += 1;
        return calls === 1 ? allMax(array) : array.fill(5);
    };
    expect(randomPassword("abc", 4, mostlyMax)).toBe("cccc");
});

test("is roughly uniform", () => {
    const counts = {};
    for (const ch of randomPassword("abcdefghij", 100000, rng)) counts[ch] = (counts[ch] || 0) + 1;
    for (const ch of "abcdefghij") expect(Math.abs(counts[ch] - 10000)).toBeLessThan(600);
});

test("refuses an empty character set and handles zero length", () => {
    expect(() => randomPassword("", 8, rng)).toThrow();
    expect(randomPassword("", 0, rng)).toBe("");
});
