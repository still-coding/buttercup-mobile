/**
 * Pick `length` characters uniformly from `chars` with crypto.getRandomValues
 * (installed by react-native-get-random-values before the app loads).
 * Rejection sampling: no character is more likely than another, and the
 * index can never fall outside the alphabet.
 */
export function randomPassword(
    chars: string,
    length: number,
    getRandomValues: (array: Uint32Array) => Uint32Array = array =>
        globalThis.crypto.getRandomValues(array)
): string {
    if (length <= 0) return "";
    const alphabet = Array.from(new Set(Array.from(chars)));
    if (alphabet.length === 0) throw new Error("Choose at least one character set");
    const n = alphabet.length;
    // Largest multiple of n that fits in 32 bits: values at or above it are redrawn
    const limit = Math.floor(0x100000000 / n) * n;
    const output: Array<string> = [];
    // getRandomValues takes at most 65536 bytes per call
    const buffer = new Uint32Array(Math.min(Math.max(length, 16), 1024));
    while (output.length < length) {
        getRandomValues(buffer);
        for (let i = 0; i < buffer.length && output.length < length; i += 1) {
            if (buffer[i] < limit) output.push(alphabet[buffer[i] % n]);
        }
    }
    buffer.fill(0);
    return output.join("");
}
