package com.buttercup.autofill;

import android.annotation.TargetApi;
import android.app.PendingIntent;
import android.app.assist.AssistStructure;
import android.content.Intent;
import android.content.IntentSender;
import android.os.Build;
import android.os.CancellationSignal;
import android.service.autofill.AutofillService;
import android.service.autofill.Dataset;
import android.service.autofill.FillCallback;
import android.service.autofill.FillContext;
import android.service.autofill.FillRequest;
import android.service.autofill.FillResponse;
import android.service.autofill.SaveCallback;
import android.service.autofill.SaveRequest;
import androidx.annotation.NonNull;
import android.util.Log;
import android.view.autofill.AutofillId;
import android.view.autofill.AutofillValue;
import android.widget.RemoteViews;


import java.util.List;

import com.buttercup.MainActivity;
import com.buttercup.MainApplication;
import com.buttercup.R;

import static android.view.View.GONE;

@TargetApi(Build.VERSION_CODES.O)
public class BCAutoFillService extends AutofillService {
    private static final String TAG = "BCAutoFillService";

    @Override
    public void onFillRequest(@NonNull FillRequest request,
                              @NonNull CancellationSignal cancellationSignal, @NonNull FillCallback callback) {
        Log.d(TAG, "onFillRequest");

        // Get the structure from the request
        List<FillContext> context = request.getFillContexts();
        AssistStructure structure = context.get(context.size() - 1).getStructure();

        // Parse the structure into fillable view IDs
        StructureParser.Result parsed = new StructureParser(structure).parse();
        // Security review 2026-12-11, finding 1: trust the web domain only
        // from a known browser, and fill only that domain's fields
        AutofillTrust.Decision decision = AutofillTrust.decide(this, parsed);
        StructureParser.Result parseResult = decision.fields;

        // Add a dataset to the response
        FillResponse.Builder fillResponseBuilder = new FillResponse.Builder();

        try {
            // Audit 2026-12-08, finding 2: no logins are offered before the
            // user unlocks. The only suggestion opens Buttercup, which asks
            // for the vault password (or fingerprint) and then fills.
            if (parseResult.isEmpty()) {
                callback.onSuccess(null);
                return;
            }

            // Add the Login With Buttercup option
            RemoteViews remoteView = new RemoteViews(getPackageName(), R.layout.autofill_list_item);
            remoteView.setTextViewText(R.id.autofill_username, getString(R.string.autofill_continue_title));
            remoteView.setViewVisibility(R.id.autofill_domain, GONE);

            // Create the sender intent so that we can start the Buttercup app and let the user choose a credential
            Intent authIntent = new Intent(this, AutoFillActivity.class);

            // The site to match logins against: only a trusted browser's
            String[] serviceIdentifiers = decision.trustedDomain != null
                    ? new String[]{decision.trustedDomain}
                    : new String[0];
            authIntent.putExtra("serviceIdentifiers", serviceIdentifiers);
            authIntent.putExtra("requestingApp", decision.appLabel);
            IntentSender intentSender = PendingIntent.getActivity(
                    this,
                    1001,
                    authIntent,
                    PendingIntent.FLAG_CANCEL_CURRENT | PendingIntent.FLAG_MUTABLE
            ).getIntentSender();

            // Finally build the Login with Buttercup dataset and add it to the list
            Dataset.Builder builder = new Dataset.Builder(remoteView);
            builder.setAuthentication(intentSender);

            // Note the dataset MUST have values set. These aren't actually used so we'll just fill dummy values out
            parseResult.email.forEach(id -> builder.setValue(id, AutofillValue.forText("-")));
            parseResult.username.forEach(id -> builder.setValue(id, AutofillValue.forText("-")));
            parseResult.password.forEach(id -> builder.setValue(id, AutofillValue.forText("-")));
            Dataset dataSet = builder.build();
            fillResponseBuilder.addDataset(dataSet);

            callback.onSuccess(fillResponseBuilder.build());
        } catch (Exception ex) {
            Log.e(TAG, ex.getMessage());
            callback.onSuccess(null);
        }
    }

    @Override
    public void onSaveRequest(@NonNull SaveRequest request, @NonNull SaveCallback callback) {
        Log.d(TAG, "onSaveRequest");
        callback.onFailure("ButtercuPQ does not support saving credentials yet.");
    }

    @Override
    public void onConnected() {
        Log.d(TAG, "onConnected");
    }

    @Override
    public void onDisconnected() {
        Log.d(TAG, "onDisconnected");
    }
}
