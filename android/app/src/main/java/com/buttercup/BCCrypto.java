package com.buttercup;

import org.spongycastle.util.encoders.Base64;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import javax.crypto.Cipher;
import javax.crypto.spec.IvParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import javax.crypto.Mac;

/**
 * Created by perry on 10/10/17.
 */

public class BCCrypto {

    public static final int IV_BYTE_LEN = 16;
    // Audit 2026-12-08, finding 7: IVs, salts and random strings come from
    // the system CSPRNG (they used to come from java.util.Random)
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String RANDOM_CHARS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXZY0123456789!@#$%^&*(){}[]<>,.?~|-=_+";

    public static String decryptText(String encryptedText, String keyHex, String ivHex, String saltHex, String hmacKeyHex, String hmacHex) throws Exception {
        byte[] encryptedData = Base64.decode(encryptedText); // In base64
        byte[] keyData = BCHelpers.hexStringToByteArray(keyHex);
        byte[] ivData = BCHelpers.hexStringToByteArray(ivHex);
        byte[] hmacKeyData = BCHelpers.hexStringToByteArray(hmacKeyHex);
        IvParameterSpec iv = new IvParameterSpec(ivData);
        SecretKeySpec skeySpec = new SecretKeySpec(keyData, "AES");
        // HMAC verification
        Mac sha256HMAC = Mac.getInstance("HmacSHA256");
        SecretKeySpec hmacSecretKey = new SecretKeySpec(hmacKeyData, "HmacSHA256");
        sha256HMAC.init(hmacSecretKey);
        String hmacTarget = encryptedText + ivHex + saltHex;
        byte[] hmacData = sha256HMAC.doFinal(hmacTarget.getBytes(StandardCharsets.UTF_8));
        String newHmacHex = BCHelpers.byteArrayToHexString(hmacData);
        // Constant-time comparison (finding 7)
        if (hmacHex == null || !MessageDigest.isEqual(
                newHmacHex.getBytes(StandardCharsets.US_ASCII),
                hmacHex.toLowerCase().getBytes(StandardCharsets.US_ASCII))) {
            throw new Exception("Authentication failed - possible tampering");
        }
        // AES decryption
        Cipher cipher = Cipher.getInstance("AES/CBC/PKCS5PADDING");
        cipher.init(Cipher.DECRYPT_MODE, skeySpec, iv);
        byte[] decrypted = cipher.doFinal(encryptedData);
        // return new String(decrypted, "UTF8");
        byte[] encodedDecryptedText = Base64.encode(decrypted); // Out base64
        return new String(encodedDecryptedText);
    }

    public static String encryptText(String b64Text, String keyHex, String saltHex, String ivHex, String hmacHexKey) throws Exception {
        String text = BCHelpers.base64ToString(b64Text); // In base64
        byte[] ivData = BCHelpers.hexStringToByteArray(ivHex);
        byte[] keyData = BCHelpers.hexStringToByteArray(keyHex);
        byte[] hmacKeyData = BCHelpers.hexStringToByteArray(hmacHexKey);
        IvParameterSpec iv = new IvParameterSpec(ivData);
        SecretKeySpec skeySpec = new SecretKeySpec(keyData, "AES");
        // AES encryption
        Cipher cipher = Cipher.getInstance("AES/CBC/PKCS5PADDING");
        cipher.init(Cipher.ENCRYPT_MODE, skeySpec, iv);
        byte[] encrypted = cipher.doFinal(text.getBytes());
        byte[] encodedEncryptedText = Base64.encode(encrypted); // Out base64
        String encryptedText = new String(encodedEncryptedText);
        // HMAC
        Mac sha256HMAC = Mac.getInstance("HmacSHA256");
        SecretKeySpec hmacSecretKey = new SecretKeySpec(hmacKeyData, "HmacSHA256");
        sha256HMAC.init(hmacSecretKey);
        String hmacTarget = encryptedText + ivHex + saltHex;
        byte[] hmacData = sha256HMAC.doFinal(hmacTarget.getBytes(StandardCharsets.UTF_8));
        String hmacHex = BCHelpers.byteArrayToHexString(hmacData);
        // Output
        return encryptedText + "|" + hmacHex + "|" + ivHex + "|" + saltHex;
    }

    private static String randomHex(int hexLength) {
        byte[] bytes = new byte[(hexLength + 1) / 2];
        RANDOM.nextBytes(bytes);
        return BCHelpers.byteArrayToHexString(bytes).toLowerCase().substring(0, hexLength);
    }

    /** 16 random bytes as 32 lowercase hex characters */
    public static String generateIV() {
        return randomHex(IV_BYTE_LEN * 2);
    }

    public static String generateRandomString(int length) {
        StringBuilder randomString = new StringBuilder(length);
        while (randomString.length() < length) {
            // nextInt(bound) is uniform: no modulo bias
            randomString.append(RANDOM_CHARS.charAt(RANDOM.nextInt(RANDOM_CHARS.length())));
        }
        return randomString.toString();
    }

    /** `length` random lowercase hex characters (length * 4 bits) */
    public static String generateSalt(int length) {
        return randomHex(length);
    }

}
