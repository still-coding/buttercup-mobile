package com.buttercup.autofill;

import android.content.Intent;
import android.os.Bundle;
import android.view.WindowManager;
import android.util.Log;
import com.facebook.react.ReactActivity;
import com.facebook.react.ReactActivityDelegate;
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint;
import com.facebook.react.defaults.DefaultReactActivityDelegate;

public class AutoFillActivity extends ReactActivity {
    private static final String TAG = "AutoFillActivity";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);
    }

    /**
     * Returns the name of the main component registered from JavaScript. This is
     * used to schedule rendering of the component.
     */
    @Override
    protected String getMainComponentName() {
        return "Buttercup";
    }

    @Override
    protected ReactActivityDelegate createReactActivityDelegate() {
        // The New Architecture runs one React instance for the whole app (the
        // application's ReactHost), so autofill is a second surface of it. The
        // launch options below tell the root component to render AutofillApp.
        Log.d(TAG, "createReactActivityDelegate");
        return new DefaultReactActivityDelegate(
            this,
            getMainComponentName(),
            DefaultNewArchitectureEntryPoint.getFabricEnabled()
        ) {
            @Override
            protected Bundle getLaunchOptions() {
                Log.d(TAG, "getLaunchOptions");
                Intent intent = getIntent();
                String[] serviceIdentifiers = intent.getStringArrayExtra("serviceIdentifiers");

                Bundle bundle = new Bundle();
                bundle.putBoolean("isContextAutoFill", true);
                bundle.putStringArray("serviceIdentifiers", serviceIdentifiers);
                return bundle;
            }
        };
    }
}
