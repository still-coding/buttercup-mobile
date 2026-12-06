package com.buttercup;

import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class BCArgon2Test {
    // Same known answers iocane/3 checks a backend against (source/v3/kdf.ts)
    private static final String PASSWORD = "iocane/3 argon2id self-test";

    private static String hex(byte[] bytes) {
        StringBuilder out = new StringBuilder();
        for (byte b : bytes) out.append(String.format("%02x", b));
        return out.toString();
    }

    private static String run(String password, int saltByte, int lanes) {
        byte[] salt = new byte[32];
        Arrays.fill(salt, (byte) saltByte);
        return hex(BCArgon2.argon2id(password.getBytes(StandardCharsets.UTF_8), salt, 19456, 2, lanes, 32));
    }

    @Test
    void matchesIocaneKnownAnswers() {
        assertEquals("232f886ea3f17a19e7dab69914bcca1e66ec5cc749e2f98879d15110fabf71f1", run(PASSWORD, 1, 1));
        assertEquals("eb8361504ee7d25ecbcfb47c89979561136448f7be81e244d98c203a8fe7184a", run(PASSWORD + "!", 1, 1));
        assertEquals("bf2bae59eae25e3a3271290b37f027602c9fd5f5277868006c6b0300ab82d8de", run(PASSWORD, 2, 1));
        assertEquals("d8516f8f1da649c7b3b7a57a567cafefd3c2f65b5a1e03bee5a94f5258737056", run(PASSWORD, 1, 4));
    }

    @Test
    void refusesParametersOutsideTheFormatBounds() {
        byte[] salt = new byte[32];
        assertThrows(IllegalArgumentException.class, () -> BCArgon2.argon2id(new byte[1], salt, 1024, 2, 1, 32));
        assertThrows(IllegalArgumentException.class, () -> BCArgon2.argon2id(new byte[1], salt, 19456, 1, 1, 32));
        assertThrows(IllegalArgumentException.class, () -> BCArgon2.argon2id(new byte[1], salt, 19456, 2, 9, 32));
        assertThrows(IllegalArgumentException.class, () -> BCArgon2.argon2id(new byte[1], new byte[8], 19456, 2, 1, 32));
    }
}
