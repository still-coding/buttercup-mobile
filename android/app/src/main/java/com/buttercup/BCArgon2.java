package com.buttercup;

import org.bouncycastle.crypto.generators.Argon2BytesGenerator;
import org.bouncycastle.crypto.params.Argon2Parameters;

import java.util.Arrays;

/**
 * Argon2id (RFC 9106, version 0x13) for iocane/3 vaults. Runs in native code
 * because Hermes has no WebAssembly and the pure-JS fallback is far too slow
 * at vault parameters. iocane checks this against known answers before use.
 */
public final class BCArgon2 {
    // KDF_BOUNDS from iocane/3: refuse anything outside them so a malformed
    // call can't allocate unbounded memory.
    static final int MIN_MEMORY_KIB = 19456;
    static final int MAX_MEMORY_KIB = 1048576;
    static final int MIN_PASSES = 2;
    static final int MAX_PASSES = 16;
    static final int MAX_LANES = 8;

    private BCArgon2() {}

    public static byte[] argon2id(byte[] password, byte[] salt, int memoryKiB, int passes, int lanes, int length) {
        if (password == null || salt == null || salt.length < 16) {
            throw new IllegalArgumentException("Invalid Argon2id input");
        }
        if (memoryKiB < MIN_MEMORY_KIB || memoryKiB > MAX_MEMORY_KIB || passes < MIN_PASSES || passes > MAX_PASSES
                || lanes < 1 || lanes > MAX_LANES || length < 16 || length > 64) {
            throw new IllegalArgumentException("Argon2id parameters out of range");
        }
        Argon2Parameters params = new Argon2Parameters.Builder(Argon2Parameters.ARGON2_id)
                .withVersion(Argon2Parameters.ARGON2_VERSION_13)
                .withSalt(salt)
                .withMemoryAsKB(memoryKiB)
                .withIterations(passes)
                .withParallelism(lanes)
                .build();
        Argon2BytesGenerator generator = new Argon2BytesGenerator();
        generator.init(params);
        byte[] output = new byte[length];
        try {
            generator.generateBytes(password, output);
        } finally {
            Arrays.fill(password, (byte) 0);
        }
        return output;
    }
}
