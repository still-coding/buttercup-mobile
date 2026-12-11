package com.buttercup;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import androidx.annotation.NonNull;

import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * App secrets store (replaces react-native-encrypted-storage, whose
 * androidx.security-crypto is deprecated; security review 2026-12-11).
 *
 * Each value is sealed with AES-256-GCM under a non-exportable Android
 * Keystore key; the item's name is bound in as associated data, so a sealed
 * value can't be moved to another name. Stored in a private
 * SharedPreferences file as "v1:" + base64(iv) + ":" + base64(ciphertext+tag).
 * No user authentication on the key: autofill reads the store in the
 * background. The values kept here are sealed again by their owners
 * (biometric unlock: a fingerprint-bound key) or hold no secrets.
 */
public class BCSecureStore extends ReactContextBaseJavaModule {
    private static final String KEYSTORE = "AndroidKeyStore";
    private static final String KEY_ALIAS = "pw.buttercup.mobile.securestore.v1";
    private static final String PREFS = "bcup_secure_store";
    private static final String TRANSFORMATION = "AES/GCM/NoPadding";
    private static final String FORMAT = "v1";
    private static final int TAG_BITS = 128;

    BCSecureStore(ReactApplicationContext context) {
        super(context);
    }

    @NonNull
    @Override
    public String getName() {
        return "BCSecureStore";
    }

    private SharedPreferences prefs() {
        return getReactApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static byte[] aad(String name) {
        return ("bcup-securestore-v1:" + name).getBytes(StandardCharsets.UTF_8);
    }

    private static synchronized SecretKey getKey() throws Exception {
        KeyStore ks = KeyStore.getInstance(KEYSTORE);
        ks.load(null);
        if (ks.containsAlias(KEY_ALIAS)) {
            return (SecretKey) ks.getKey(KEY_ALIAS, null);
        }
        KeyGenerator gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE);
        gen.init(new KeyGenParameterSpec.Builder(
                KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .setRandomizedEncryptionRequired(true)
                .build());
        return gen.generateKey();
    }

    static String seal(SecretKey key, String name, String value) throws Exception {
        Cipher cipher = Cipher.getInstance(TRANSFORMATION);
        cipher.init(Cipher.ENCRYPT_MODE, key); // the Keystore picks a fresh random IV
        cipher.updateAAD(aad(name));
        byte[] ct = cipher.doFinal(value.getBytes(StandardCharsets.UTF_8));
        return FORMAT + ":" + Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP)
                + ":" + Base64.encodeToString(ct, Base64.NO_WRAP);
    }

    static String open(SecretKey key, String name, String stored) throws Exception {
        String[] parts = stored.split(":", 3);
        if (parts.length != 3 || !FORMAT.equals(parts[0])) {
            throw new IllegalStateException("Unknown secure store format");
        }
        Cipher cipher = Cipher.getInstance(TRANSFORMATION);
        cipher.init(Cipher.DECRYPT_MODE, key,
                new GCMParameterSpec(TAG_BITS, Base64.decode(parts[1], Base64.NO_WRAP)));
        cipher.updateAAD(aad(name));
        // Throws AEADBadTagException if the value was changed or moved
        byte[] pt = cipher.doFinal(Base64.decode(parts[2], Base64.NO_WRAP));
        return new String(pt, StandardCharsets.UTF_8);
    }

    /** The value, or null when nothing is stored under the name */
    @ReactMethod
    public synchronized void getItem(String name, Promise promise) {
        try {
            String stored = prefs().getString(name, null);
            promise.resolve(stored == null ? null : open(getKey(), name, stored));
        } catch (Exception e) {
            promise.reject("ERR_SECURE_STORE_READ", "Failed reading secure storage", e);
        }
    }

    @ReactMethod
    public synchronized void setItem(String name, String value, Promise promise) {
        try {
            String sealed = seal(getKey(), name, value);
            if (!prefs().edit().putString(name, sealed).commit()) {
                throw new IllegalStateException("Could not save");
            }
            promise.resolve(null);
        } catch (Exception e) {
            promise.reject("ERR_SECURE_STORE_WRITE", "Failed writing secure storage", e);
        }
    }

    @ReactMethod
    public synchronized void removeItem(String name, Promise promise) {
        if (prefs().edit().remove(name).commit()) promise.resolve(null);
        else promise.reject("ERR_SECURE_STORE_WRITE", "Failed removing from secure storage");
    }

    @ReactMethod
    public synchronized void clear(Promise promise) {
        if (prefs().edit().clear().commit()) promise.resolve(null);
        else promise.reject("ERR_SECURE_STORE_WRITE", "Failed clearing secure storage");
    }
}
