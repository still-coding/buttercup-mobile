package com.buttercup;

import android.app.Activity;
import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyPermanentlyInvalidatedException;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import androidx.annotation.NonNull;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.FragmentActivity;

import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;

import java.security.KeyStore;
import java.util.Arrays;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Fingerprint unlock (audit 2026-12-08, finding 8).
 *
 * Each vault's master password is encrypted with its own AES-256-GCM key in
 * the Android Keystore. The key can only be used through BiometricPrompt with
 * a CryptoObject: a successful strong biometric check is what unlocks the
 * cipher, not a yes/no answer the app could skip. Enrolling a new fingerprint
 * invalidates the key, so the password has to be entered again.
 *
 * Stored form: base64(iv[12] || ciphertext+tag).
 */
public class BCBiometrics extends ReactContextBaseJavaModule {
    private static final String KEYSTORE = "AndroidKeyStore";
    private static final String TRANSFORMATION = "AES/GCM/NoPadding";
    private static final int IV_LENGTH = 12;
    private static final int TAG_BITS = 128;
    private static final int AUTHENTICATORS = BiometricManager.Authenticators.BIOMETRIC_STRONG;

    private interface CipherStep {
        String run(Cipher cipher) throws Exception;
    }

    BCBiometrics(ReactApplicationContext context) {
        super(context);
    }

    @NonNull
    @Override
    public String getName() {
        return "BCBiometrics";
    }

    @ReactMethod
    public void isAvailable(Promise promise) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
            promise.resolve(false);
            return;
        }
        int status = BiometricManager.from(getReactApplicationContext()).canAuthenticate(AUTHENTICATORS);
        promise.resolve(status == BiometricManager.BIOMETRIC_SUCCESS);
    }

    /** Encrypt (base64) plaintext after a fingerprint check; resolves null if cancelled */
    @ReactMethod
    public void encrypt(String alias, String plaintextB64, String title, Promise promise) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
            promise.reject("UNSUPPORTED", "Fingerprint unlock needs Android 6 or later");
            return;
        }
        byte[] plaintext = Base64.decode(plaintextB64, Base64.NO_WRAP);
        Cipher cipher;
        try {
            cipher = Cipher.getInstance(TRANSFORMATION);
            try {
                cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey(alias));
            } catch (KeyPermanentlyInvalidatedException ex) {
                // Fingerprints changed since this key was made: start over
                deleteKeyEntry(alias);
                cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey(alias));
            }
        } catch (Exception ex) {
            Arrays.fill(plaintext, (byte) 0);
            promise.reject("CRYPTO_FAILED", "Failed preparing the fingerprint key", ex);
            return;
        }
        authenticate(cipher, title, promise, c -> {
            try {
                byte[] sealed = c.doFinal(plaintext);
                byte[] iv = c.getIV();
                byte[] out = new byte[iv.length + sealed.length];
                System.arraycopy(iv, 0, out, 0, iv.length);
                System.arraycopy(sealed, 0, out, iv.length, sealed.length);
                return Base64.encodeToString(out, Base64.NO_WRAP);
            } finally {
                Arrays.fill(plaintext, (byte) 0);
            }
        });
    }

    /** Decrypt after a fingerprint check; resolves null if cancelled */
    @ReactMethod
    public void decrypt(String alias, String sealedB64, String title, Promise promise) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
            promise.reject("UNSUPPORTED", "Fingerprint unlock needs Android 6 or later");
            return;
        }
        byte[] data;
        Cipher cipher;
        try {
            data = Base64.decode(sealedB64, Base64.NO_WRAP);
            if (data.length <= IV_LENGTH) throw new IllegalArgumentException("Stored value too short");
            SecretKey key = getKey(alias);
            if (key == null) {
                promise.reject("KEY_MISSING", "The fingerprint key for this vault is gone");
                return;
            }
            cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, data, 0, IV_LENGTH));
        } catch (KeyPermanentlyInvalidatedException ex) {
            deleteKeyEntry(alias);
            promise.reject("KEY_INVALIDATED", "Fingerprints changed since fingerprint unlock was turned on");
            return;
        } catch (Exception ex) {
            promise.reject("CRYPTO_FAILED", "Failed preparing the fingerprint key", ex);
            return;
        }
        final byte[] sealed = data;
        authenticate(cipher, title, promise, c -> {
            byte[] plaintext = c.doFinal(sealed, IV_LENGTH, sealed.length - IV_LENGTH);
            try {
                return Base64.encodeToString(plaintext, Base64.NO_WRAP);
            } finally {
                Arrays.fill(plaintext, (byte) 0);
            }
        });
    }

    @ReactMethod
    public void deleteKey(String alias, Promise promise) {
        deleteKeyEntry(alias);
        promise.resolve(true);
    }

    private void authenticate(Cipher cipher, String title, Promise promise, CipherStep step) {
        Activity activity = getCurrentActivity();
        if (!(activity instanceof FragmentActivity)) {
            promise.reject("NO_ACTIVITY", "No screen to show the fingerprint prompt on");
            return;
        }
        FragmentActivity fragmentActivity = (FragmentActivity) activity;
        fragmentActivity.runOnUiThread(() -> {
            BiometricPrompt prompt = new BiometricPrompt(
                    fragmentActivity,
                    ContextCompat.getMainExecutor(fragmentActivity),
                    new BiometricPrompt.AuthenticationCallback() {
                        @Override
                        public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
                            BiometricPrompt.CryptoObject crypto = result.getCryptoObject();
                            if (crypto == null || crypto.getCipher() == null) {
                                promise.reject("CRYPTO_FAILED", "No cipher after the fingerprint check");
                                return;
                            }
                            try {
                                promise.resolve(step.run(crypto.getCipher()));
                            } catch (Exception ex) {
                                promise.reject("CRYPTO_FAILED", "Fingerprint unlock failed", ex);
                            }
                        }

                        @Override
                        public void onAuthenticationError(int code, @NonNull CharSequence message) {
                            if (code == BiometricPrompt.ERROR_USER_CANCELED
                                    || code == BiometricPrompt.ERROR_NEGATIVE_BUTTON
                                    || code == BiometricPrompt.ERROR_CANCELED) {
                                promise.resolve(null);
                            } else {
                                promise.reject("BIOMETRIC_ERROR", message.toString());
                            }
                        }
                    });
            BiometricPrompt.PromptInfo info = new BiometricPrompt.PromptInfo.Builder()
                    .setTitle(title)
                    .setNegativeButtonText("Use password")
                    .setAllowedAuthenticators(AUTHENTICATORS)
                    .build();
            prompt.authenticate(info, new BiometricPrompt.CryptoObject(cipher));
        });
    }

    private SecretKey getKey(String alias) throws Exception {
        KeyStore keyStore = KeyStore.getInstance(KEYSTORE);
        keyStore.load(null);
        return (SecretKey) keyStore.getKey(alias, null);
    }

    private SecretKey getOrCreateKey(String alias) throws Exception {
        SecretKey existing = getKey(alias);
        if (existing != null) return existing;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            try {
                return generateKey(alias, true);
            } catch (Exception ex) {
                // No secure element (StrongBoxUnavailableException): the
                // TEE-backed Keystore is used instead
                deleteKeyEntry(alias);
            }
        }
        return generateKey(alias, false);
    }

    private SecretKey generateKey(String alias, boolean strongBox) throws Exception {
        KeyGenParameterSpec.Builder builder = new KeyGenParameterSpec.Builder(
                alias, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .setUserAuthenticationRequired(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            builder.setInvalidatedByBiometricEnrollment(true);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            // Every use needs its own strong biometric check (no time window)
            builder.setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG);
        }
        if (strongBox && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            builder.setIsStrongBoxBacked(true);
        }
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE);
        generator.init(builder.build());
        return generator.generateKey();
    }

    private void deleteKeyEntry(String alias) {
        try {
            KeyStore keyStore = KeyStore.getInstance(KEYSTORE);
            keyStore.load(null);
            keyStore.deleteEntry(alias);
        } catch (Exception ignored) {
            // Already gone
        }
    }
}
