package com.buttercup.autofill;

import android.app.assist.AssistStructure;
import android.os.Build;
import androidx.annotation.Nullable;
import androidx.annotation.RequiresApi;
import android.text.InputType;
import android.util.Log;
import android.view.View;
import android.view.autofill.AutofillId;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * Parse AssistStructure and guess username and password fields.
 */
@RequiresApi(api = Build.VERSION_CODES.O)
class StructureParser {
    static private final String TAG = StructureParser.class.getName();

    final private AssistStructure structure;
    private Result result;

    StructureParser(AssistStructure structure) {
        this.structure = structure;
    }

    Result parse() {
        result = new Result();
        if (structure.getActivityComponent() != null) {
            result.packageName = structure.getActivityComponent().getPackageName();
        }
        for (int i=0; i<structure.getWindowNodeCount(); ++i) {
            AssistStructure.WindowNode windowNode = structure.getWindowNodeAt(i);
            result.title.add(windowNode.getTitle());
            parseViewNode(windowNode.getRootViewNode(), null);
        }
        return result;
    }

    private void parseViewNode(AssistStructure.ViewNode node, @Nullable String parentDomain) {
        // A field belongs to the web domain of its nearest node that declares
        // one (an iframe declares its own)
        String domain = node.getWebDomain() != null ? node.getWebDomain() : parentDomain;
        if (node.isFocused() && result.focusedDomain == null) {
            result.focusedDomain = domain;
            result.hasFocus = true;
        }
        int before = result.username.size() + result.email.size() + result.password.size();

        String[] hints = node.getAutofillHints();

        if (hints == null) {
            // Could not find native autofill hints.
            // Try to infer any hints from the ID of the field (ie the #id of a webbased text input)
            String inferredHint = inferHint(node, node.getIdEntry());
            if (inferredHint != null) {
                hints = new String[]{inferredHint};
            }
        }

        if (hints != null && hints.length > 0) {
            if (Arrays.stream(hints).anyMatch(View.AUTOFILL_HINT_USERNAME::equals))
                result.username.add(node.getAutofillId());
            else if (Arrays.stream(hints).anyMatch(View.AUTOFILL_HINT_EMAIL_ADDRESS::equals))
                result.email.add(node.getAutofillId());
            else if (Arrays.stream(hints).anyMatch(View.AUTOFILL_HINT_PASSWORD::equals))
                result.password.add(node.getAutofillId());
        } else if (node.getAutofillType() == View.AUTOFILL_TYPE_TEXT) {
            // Attempt to match based on Field Type
            int inputType = node.getInputType();
            switch (inputType) {
                case InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_WEB_EMAIL_ADDRESS:
                    result.email.add(node.getAutofillId());
                    break;
                case InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD:
                case InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_WEB_PASSWORD:
                    result.password.add(node.getAutofillId());
                    break;
                default:
                    break;
            }
        }

        if (result.username.size() + result.email.size() + result.password.size() > before) {
            result.fieldDomain.put(node.getAutofillId(), domain);
        }

        // Finally look for domain names
        String webDomain = node.getWebDomain();
        if (webDomain != null && !result.webDomain.contains(webDomain)) {
            result.webDomain.add(webDomain);
        }

        for (int i=0; i<node.getChildCount(); ++i) {
            parseViewNode(node.getChildAt(i), domain);
        }

    }

    // Attempt to infer the AutoFill type from a string
    private String inferHint(AssistStructure.ViewNode node, @Nullable String actualHint) {
        if (actualHint == null) return null;

        String hint = actualHint.toLowerCase();
        if (hint.contains("label") || hint.contains("container")) {
            return null;
        }

        if (hint.contains("password")) return View.AUTOFILL_HINT_PASSWORD;
        if (hint.contains("username")
                || (hint.contains("login") && hint.contains("id")))
            return View.AUTOFILL_HINT_USERNAME;
        if (hint.contains("email")) return View.AUTOFILL_HINT_EMAIL_ADDRESS;
        if (hint.contains("name")) return View.AUTOFILL_HINT_NAME;
        if (hint.contains("phone")) return View.AUTOFILL_HINT_PHONE;
        return null;
    }

    static class Result {
        final List<CharSequence> title;
        final List<String> webDomain;
        final List<AutofillId> username;
        final List<AutofillId> email;
        final List<AutofillId> password;
        /** Web domain of each fillable field (null outside web content) */
        final Map<AutofillId, String> fieldDomain = new HashMap<>();
        /** App that asked for autofill */
        @Nullable String packageName;
        /** Web domain of the focused field */
        @Nullable String focusedDomain;
        boolean hasFocus = false;

        private Result() {
            title = new ArrayList<>();
            webDomain = new ArrayList<>();
            username = new ArrayList<>();
            email = new ArrayList<>();
            password = new ArrayList<>();
        }

        /** The web domain the request is for: the focused field's, else the first password field's */
        @Nullable
        String requestDomain() {
            if (hasFocus) return focusedDomain;
            if (!password.isEmpty()) return fieldDomain.get(password.get(0));
            AutofillId[] all = getAllAutoFillIds();
            return all.length > 0 ? fieldDomain.get(all[0]) : null;
        }

        /** Only the fields of one web domain (null: fields outside web content) */
        Result onlyDomain(@Nullable String domain) {
            Result scoped = new Result();
            scoped.packageName = packageName;
            scoped.focusedDomain = focusedDomain;
            scoped.hasFocus = hasFocus;
            scoped.title.addAll(title);
            if (domain != null) scoped.webDomain.add(domain);
            for (AutofillId id : username) if (Objects.equals(fieldDomain.get(id), domain)) scoped.username.add(id);
            for (AutofillId id : email) if (Objects.equals(fieldDomain.get(id), domain)) scoped.email.add(id);
            for (AutofillId id : password) if (Objects.equals(fieldDomain.get(id), domain)) scoped.password.add(id);
            for (AutofillId id : scoped.getAllAutoFillIds()) scoped.fieldDomain.put(id, domain);
            return scoped;
        }

        boolean isEmpty() {
            return username.isEmpty() && email.isEmpty() && password.isEmpty();
        }

        public AutofillId[] getAllAutoFillIds() {
            ArrayList<AutofillId> autofillIds = new ArrayList<>();
            autofillIds.addAll(username);
            autofillIds.addAll(email);
            autofillIds.addAll(password);

            AutofillId[] finalAutoFillIds = new AutofillId[autofillIds.size()];
            return autofillIds.toArray(finalAutoFillIds);
        }
    }
}
