package com.buttercup;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class BCCryptoTest {

    @Test
    void decryptText_decryptsEncryptedText() throws Exception {
        String derivedKey = BCDerivation.deriveKeyFromPassword("test", "abc123", 10000, 512);
        String keyHex = derivedKey.substring(0, 64);
        String hmacKeyHex = derivedKey.substring(64);
        String saltHex = BCCrypto.generateSalt(16);
        String ivHex = BCCrypto.generateIV();
        // Encrypt
        String source = BCHelpers.stringToBase64("This is some text!");
        String encrypted = BCCrypto.encryptText(source, keyHex, saltHex, ivHex, hmacKeyHex);
        // Extract
        String[] parts = encrypted.split("\\|");
        // Decrypt
        String decrypted = BCCrypto.decryptText(parts[0], keyHex, parts[2], parts[3], hmacKeyHex, parts[1]);
        String decoded = BCHelpers.base64ToString(decrypted);
        assertEquals("This is some text!", decoded);
    }

    @Test
    void encryptText_encryptsText() throws Exception {
        String derivedKey = BCDerivation.deriveKeyFromPassword("test", "abc123", 10000, 512);
        String keyHex = derivedKey.substring(0, 64);
        String hmacKeyHex = derivedKey.substring(64);
        String saltHex = BCCrypto.generateSalt(16);
        String ivHex = BCCrypto.generateIV();
        // Encrypt
        String source = BCHelpers.stringToBase64("This is some text!");
        String encrypted = BCCrypto.encryptText(source, keyHex, saltHex, ivHex, hmacKeyHex);
        // Test
        String[] parts = encrypted.split("\\|");
        assertEquals(4, parts.length);
    }

    @Test
    void generateIV_generatesCorrectByteLength() throws Exception {
        String iv = BCCrypto.generateIV();
        assertEquals(BCCrypto.IV_BYTE_LEN * 2, iv.length());
    }

    @Test
    void generateRandomString_generatesCorrectLength() {
        String str = BCCrypto.generateRandomString(48);
        assertEquals(48, str.length());
    }

    @Test
    void generateSalt_generatesCorrectLength() {
        String salt = BCCrypto.generateSalt(16);
        assertEquals(16, salt.length());
    }


    // Audit 2026-12-08, finding 7
    @Test
    void generateIV_isRandomHexOfFullLength() {
        String a = BCCrypto.generateIV();
        String b = BCCrypto.generateIV();
        assertEquals(32, a.length());
        assertTrue(a.matches("[0-9a-f]{32}"));
        assertNotEquals(a, b);
    }

    @Test
    void generateSalt_isRandomHexOfRequestedLength() {
        for (int length : new int[] { 1, 12, 16, 33, 64 }) {
            String salt = BCCrypto.generateSalt(length);
            assertEquals(length, salt.length());
            assertTrue(salt.matches("[0-9a-f]+"));
        }
        assertNotEquals(BCCrypto.generateSalt(32), BCCrypto.generateSalt(32));
    }

    @Test
    void decryptText_rejectsWrongHmac() throws Exception {
        String derivedKey = BCDerivation.deriveKeyFromPassword("test", "abc123", 10000, 512);
        String keyHex = derivedKey.substring(0, 64);
        String hmacKeyHex = derivedKey.substring(64);
        String saltHex = BCCrypto.generateSalt(16);
        String ivHex = BCCrypto.generateIV();
        String encrypted = BCCrypto.encryptText(BCHelpers.stringToBase64("secret"), keyHex, saltHex, ivHex, hmacKeyHex);
        String[] parts = encrypted.split("\\|");
        char last = parts[1].charAt(parts[1].length() - 1);
        String badHmac = parts[1].substring(0, parts[1].length() - 1) + (last == '0' ? '1' : '0');
        assertThrows(Exception.class, () -> BCCrypto.decryptText(parts[0], keyHex, ivHex, saltHex, hmacKeyHex, badHmac));
        assertThrows(Exception.class, () -> BCCrypto.decryptText(parts[0], keyHex, ivHex, saltHex, hmacKeyHex, null));
        // Upper-case hex from another writer still verifies
        BCCrypto.decryptText(parts[0], keyHex, ivHex, saltHex, hmacKeyHex, parts[1].toUpperCase());
    }
}
