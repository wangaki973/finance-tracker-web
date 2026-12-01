package com.myfinance.tracker.update;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "AppUpdate")
public class AppUpdatePlugin extends Plugin {
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final ApkDownloader downloader = new ApkDownloader();
    private volatile File verifiedApk;

    @PluginMethod
    public void getCurrentVersion(PluginCall call) {
        try {
            PackageInfo info = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            long versionCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? info.getLongVersionCode()
                : info.versionCode;
            JSObject result = new JSObject();
            result.put("versionCode", versionCode);
            result.put("versionName", info.versionName == null ? "" : info.versionName);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("cannot-read-app-version", error);
        }
    }

    @PluginMethod
    public void download(PluginCall call) {
        String url = call.getString("url");
        String sha256 = call.getString("sha256");
        if (url == null || sha256 == null) {
            call.reject("missing-download-arguments");
            return;
        }

        executor.execute(() -> {
            try {
                File updateCache = new File(getContext().getCacheDir(), "app-updates");
                ApkDownloader.DownloadedApk result = downloader.download(
                    url,
                    sha256,
                    updateCache,
                    (downloaded, total) -> {
                        JSObject progress = new JSObject();
                        progress.put("downloadedBytes", downloaded);
                        progress.put("totalBytes", total);
                        notifyListeners("downloadProgress", progress);
                    }
                );
                verifiedApk = result.file;
                JSObject payload = new JSObject();
                payload.put("path", result.file.getAbsolutePath());
                payload.put("sha256", result.sha256);
                call.resolve(payload);
            } catch (Exception error) {
                call.reject(error.getMessage() == null ? "apk-download-failed" : error.getMessage(), error);
            }
        });
    }

    @PluginMethod
    public void requestInstall(PluginCall call) {
        File apk = verifiedApk;
        if (apk == null || !apk.exists()) {
            call.reject("no-verified-apk");
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
            !getContext().getPackageManager().canRequestPackageInstalls()) {
            Intent settings = new Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + getContext().getPackageName())
            );
            settings.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(settings);
            JSObject result = new JSObject();
            result.put("status", "permission-required");
            call.resolve(result);
            return;
        }

        Uri apkUri = FileProvider.getUriForFile(
            getContext(),
            getContext().getPackageName() + ".fileprovider",
            apk
        );
        Intent install = new Intent(Intent.ACTION_VIEW);
        install.setDataAndType(apkUri, "application/vnd.android.package-archive");
        install.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(install);
        JSObject result = new JSObject();
        result.put("status", "opened");
        call.resolve(result);
    }

    @Override
    protected void handleOnDestroy() {
        verifiedApk = null;
        executor.shutdownNow();
        super.handleOnDestroy();
    }
}
