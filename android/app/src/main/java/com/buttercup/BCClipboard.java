package com.buttercup;

import android.content.ClipData;
import android.content.ClipDescription;
import android.content.ClipboardManager;
import android.content.Context;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.PersistableBundle;

import androidx.annotation.NonNull;

import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;

/**
 * Copying secrets (audit 2026-12-08, finding 11): the clip is marked
 * sensitive, so Android 13+ hides it in the copy preview and keyboards keep it
 * out of their clipboard history, and it is cleared after a delay unless
 * something else was copied in the meantime.
 */
public class BCClipboard extends ReactContextBaseJavaModule {
    // ClipDescription.EXTRA_IS_SENSITIVE (API 33); keyboards read the same key on older versions
    private static final String EXTRA_IS_SENSITIVE = "android.content.extra.IS_SENSITIVE";

    private final Handler handler = new Handler(Looper.getMainLooper());
    private Runnable pendingClear = null;
    private ClipboardManager.OnPrimaryClipChangedListener changeListener = null;

    BCClipboard(ReactApplicationContext context) {
        super(context);
    }

    @NonNull
    @Override
    public String getName() {
        return "BCClipboard";
    }

    @ReactMethod
    public void copySecret(String text, int clearAfterSeconds, Promise promise) {
        handler.post(() -> {
            try {
                ClipboardManager clipboard = (ClipboardManager) getReactApplicationContext()
                        .getSystemService(Context.CLIPBOARD_SERVICE);
                cancelPendingClear(clipboard);
                ClipData clip = ClipData.newPlainText("ButtercuPQ", text);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                    PersistableBundle extras = new PersistableBundle();
                    extras.putBoolean(EXTRA_IS_SENSITIVE, true);
                    clip.getDescription().setExtras(extras);
                }
                clipboard.setPrimaryClip(clip);
                if (clearAfterSeconds > 0) {
                    // Registered after our own change, so only later copies cancel the clear
                    changeListener = () -> cancelPendingClear(clipboard);
                    clipboard.addPrimaryClipChangedListener(changeListener);
                    pendingClear = () -> {
                        removeListener(clipboard);
                        pendingClear = null;
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                            clipboard.clearPrimaryClip();
                        } else {
                            clipboard.setPrimaryClip(ClipData.newPlainText("", ""));
                        }
                    };
                    handler.postDelayed(pendingClear, clearAfterSeconds * 1000L);
                }
                promise.resolve(true);
            } catch (Exception ex) {
                promise.reject("CLIPBOARD_FAILED", ex);
            }
        });
    }

    private void cancelPendingClear(ClipboardManager clipboard) {
        if (pendingClear != null) {
            handler.removeCallbacks(pendingClear);
            pendingClear = null;
        }
        removeListener(clipboard);
    }

    private void removeListener(ClipboardManager clipboard) {
        if (changeListener != null) {
            clipboard.removePrimaryClipChangedListener(changeListener);
            changeListener = null;
        }
    }
}
