package com.buttercup.autofill;

import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.annotation.Nullable;
import androidx.annotation.RequiresApi;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/**
 * Which web domain an autofill request may be matched against.
 *
 * Security review 2026-12-11, finding 1: any app can put a web domain on its
 * own views (ViewStructure.setWebDomain). Only a known browser reports the
 * site the user is actually on, so only a browser's domain is trusted. Any
 * other app gets no automatic match: the user sees which app asks and picks
 * a login by hand. In a browser only the fields of the page's domain are
 * filled, so a password field in a frame from another site gets nothing.
 */
@RequiresApi(api = Build.VERSION_CODES.O)
final class AutofillTrust {
    private AutofillTrust() {}

    // Browsers whose autofill structure carries the page's real domain
    private static final Set<String> BROWSERS = new HashSet<>(Arrays.asList(
            "com.android.chrome", "com.chrome.beta", "com.chrome.dev", "com.chrome.canary",
            "org.chromium.chrome", "com.google.android.apps.chrome",
            "org.mozilla.firefox", "org.mozilla.firefox_beta", "org.mozilla.fenix",
            "org.mozilla.fennec_fdroid", "us.spotco.fennec_dos", "io.github.forkmaintainers.iceraven",
            "com.brave.browser", "com.brave.browser_beta", "com.brave.browser_nightly",
            "com.microsoft.emmx", "com.sec.android.app.sbrowser", "com.sec.android.app.sbrowser.beta",
            "com.vivaldi.browser", "com.vivaldi.browser.snapshot",
            "com.duckduckgo.mobile.android", "com.opera.browser", "com.opera.browser.beta",
            "com.opera.mini.native", "org.cromite.cromite", "com.kiwibrowser.browser",
            "com.ecosia.android", "com.mi.globalbrowser", "com.yandex.browser"
    ));

    // A look-alike sideloaded under a browser's package name must not count:
    // the browser has to come with the phone or from one of these stores
    private static final Set<String> TRUSTED_INSTALLERS = new HashSet<>(Arrays.asList(
            "com.android.vending",            // Google Play
            "com.aurora.store",               // Aurora (Google Play)
            "org.fdroid.fdroid", "org.fdroid.basic", "com.looker.droidify", "com.machiav3lli.fdroid",
            "com.sec.android.app.samsungapps" // Galaxy Store
    ));

    static final class Decision {
        /** Package of the app that asked */
        @Nullable final String packageName;
        /** Its name for display */
        final String appLabel;
        /** The site to match logins against, or null (not a trusted browser, or no site) */
        @Nullable final String trustedDomain;
        /** The fields to fill */
        final StructureParser.Result fields;

        Decision(@Nullable String packageName, String appLabel, @Nullable String trustedDomain,
                 StructureParser.Result fields) {
            this.packageName = packageName;
            this.appLabel = appLabel;
            this.trustedDomain = trustedDomain;
            this.fields = fields;
        }
    }

    static Decision decide(Context context, StructureParser.Result parsed) {
        String pkg = parsed.packageName;
        String label = appLabel(context, pkg);
        if (isTrustedBrowser(context, pkg)) {
            String domain = parsed.requestDomain();
            return new Decision(pkg, label, domain, parsed.onlyDomain(domain));
        }
        // Any other app: no automatic match (the user picks a login by hand and
        // sees which app asks). It may get all its fields filled, web views
        // included: the app controls its own web views anyway.
        return new Decision(pkg, label, null, parsed);
    }

    static boolean isTrustedBrowser(Context context, @Nullable String pkg) {
        if (pkg == null || !BROWSERS.contains(pkg)) return false;
        PackageManager pm = context.getPackageManager();
        try {
            ApplicationInfo info = pm.getApplicationInfo(pkg, 0);
            if ((info.flags & (ApplicationInfo.FLAG_SYSTEM | ApplicationInfo.FLAG_UPDATED_SYSTEM_APP)) != 0) {
                return true;
            }
            String installer = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                    ? pm.getInstallSourceInfo(pkg).getInstallingPackageName()
                    : pm.getInstallerPackageName(pkg);
            return installer != null && TRUSTED_INSTALLERS.contains(installer);
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }

    static String appLabel(Context context, @Nullable String pkg) {
        if (pkg == null) return "an unknown app";
        PackageManager pm = context.getPackageManager();
        try {
            CharSequence label = pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0));
            return label != null && label.length() > 0 ? label.toString() + " (" + pkg + ")" : pkg;
        } catch (PackageManager.NameNotFoundException e) {
            // Not visible to us (Android 11+ package visibility): the package name is still exact
            return pkg;
        }
    }
}
