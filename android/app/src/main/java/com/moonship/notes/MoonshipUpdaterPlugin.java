package com.moonship.notes;

import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.Log;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * In-app APK updater: downloads a GitHub Release APK into the app cache and
 * hands it to Android's package installer through the app's FileProvider.
 * Nothing is installed silently - the user confirms in the system installer.
 */
@CapacitorPlugin(name = "MoonshipUpdater")
public class MoonshipUpdaterPlugin extends Plugin {
    private static final String TAG = "MoonshipUpdater";
    private static final String UPDATES_DIR = "updates";
    private static final int MAX_REDIRECTS = 6;
    private static final int CONNECT_TIMEOUT_MS = 20000;
    private static final int READ_TIMEOUT_MS = 60000;

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final AtomicBoolean cancelled = new AtomicBoolean(false);

    @Override
    protected void handleOnDestroy() {
        cancelled.set(true);
        executor.shutdownNow();
        super.handleOnDestroy();
    }

    private File updatesDir() {
        File dir = new File(getContext().getCacheDir(), UPDATES_DIR);
        if (!dir.exists()) {
            //noinspection ResultOfMethodCallIgnored
            dir.mkdirs();
        }
        return dir;
    }

    private static String safeFileName(String name) {
        String raw = name == null ? "" : name.trim();
        String clean = raw.replaceAll("[^A-Za-z0-9._-]", "_");
        if (clean.isEmpty()) clean = "moonship-notes-update";
        if (!clean.toLowerCase(Locale.US).endsWith(".apk")) clean = clean + ".apk";
        return clean;
    }

    private static boolean isAllowedHost(String host) {
        if (host == null) return false;
        String lower = host.toLowerCase(Locale.US);
        return lower.equals("github.com")
            || lower.endsWith(".github.com")
            || lower.equals("githubusercontent.com")
            || lower.endsWith(".githubusercontent.com");
    }

    private void resolveOnUi(PluginCall call, JSObject data) {
        if (getActivity() == null) return;
        getActivity().runOnUiThread(() -> call.resolve(data));
    }

    private void rejectOnUi(PluginCall call, String message, String code) {
        if (getActivity() == null) {
            call.reject(message, code);
            return;
        }
        getActivity().runOnUiThread(() -> call.reject(message, code));
    }

    private void notifyProgressOnUi(int progress, long downloaded, long total) {
        if (getActivity() == null) return;
        JSObject data = new JSObject();
        data.put("progress", progress);
        data.put("downloaded", downloaded);
        data.put("total", total);
        getActivity().runOnUiThread(() -> notifyListeners("downloadProgress", data));
    }

    @PluginMethod
    public void cancelDownload(PluginCall call) {
        cancelled.set(true);
        call.resolve();
    }

    @PluginMethod
    public void checkInstallPermission(PluginCall call) {
        JSObject result = new JSObject();
        result.put("granted", !needsInstallPermission());
        call.resolve(result);
    }

    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        if (!needsInstallPermission()) {
            JSObject result = new JSObject();
            result.put("granted", true);
            call.resolve(result);
            return;
        }
        if (getActivity() == null) {
            call.reject("The app is not in the foreground", "NO_ACTIVITY");
            return;
        }
        getActivity().runOnUiThread(() -> {
            try {
                Intent intent = new Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + getContext().getPackageName())
                );
                getActivity().startActivity(intent);
                call.resolve();
            } catch (Exception error) {
                Log.e(TAG, "Could not open install settings", error);
                call.reject("Could not open the install permission settings");
            }
        });
    }

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        final String url = call.getString("url");
        final String fileName = safeFileName(call.getString("fileName"));
        if (url == null || url.trim().isEmpty()) {
            call.reject("Missing update download URL", "BAD_REQUEST");
            return;
        }
        final String targetUrl = url.trim();
        executor.execute(() -> downloadAndInstallBlocking(call, targetUrl, fileName));
    }

    @PluginMethod
    public void shareFile(PluginCall call) {
        String fileName = call.getString("fileName");
        String mimeType = call.getString("mimeType", "application/octet-stream");
        String base64 = call.getString("base64");
        if (fileName == null || base64 == null) {
            call.reject("Missing file data", "BAD_REQUEST");
            return;
        }
        if (getActivity() == null) {
            call.reject("The app is not in the foreground", "NO_ACTIVITY");
            return;
        }
        try {
            String clean = fileName.replaceAll("[^A-Za-z0-9._-]", "_");
            File dir = new File(getContext().getCacheDir(), "exports");
            if (!dir.exists()) {
                //noinspection ResultOfMethodCallIgnored
                dir.mkdirs();
            }
            File file = new File(dir, clean);
            byte[] data = android.util.Base64.decode(base64, android.util.Base64.DEFAULT);
            FileOutputStream out = new FileOutputStream(file);
            out.write(data);
            out.close();
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
            getActivity().runOnUiThread(() -> {
                Intent intent = new Intent(Intent.ACTION_SEND);
                intent.setType(mimeType);
                intent.putExtra(Intent.EXTRA_STREAM, uri);
                intent.putExtra(Intent.EXTRA_SUBJECT, clean);
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                intent.setClipData(ClipData.newRawUri("export", uri));
                Intent chooser = Intent.createChooser(intent, "Share note");
                chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getActivity().startActivity(chooser);
                call.resolve();
            });
        } catch (Exception error) {
            Log.e(TAG, "Could not share export", error);
            call.reject("Could not share the file");
        }
    }

    @PluginMethod
    public void install(PluginCall call) {
        String fileName = safeFileName(call.getString("fileName"));
        File file = new File(updatesDir(), fileName);
        if (!file.exists()) {
            call.reject("No downloaded update was found. Download it again.", "NOT_DOWNLOADED");
            return;
        }
        installFile(call, file);
    }

    private boolean needsInstallPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            return !getContext().getPackageManager().canRequestPackageInstalls();
        }
        return false;
    }

    private void installFile(PluginCall call, File file) {
        if (needsInstallPermission()) {
            JSObject result = new JSObject();
            result.put("needsPermission", true);
            resolveOnUi(call, result);
            return;
        }
        if (getActivity() == null) {
            rejectOnUi(call, "The app is not in the foreground", "NO_ACTIVITY");
            return;
        }
        getActivity().runOnUiThread(() -> {
            try {
                Uri uri = FileProvider.getUriForFile(
                    getContext(),
                    getContext().getPackageName() + ".fileprovider",
                    file
                );
                Intent intent = new Intent(Intent.ACTION_VIEW);
                intent.setDataAndType(uri, "application/vnd.android.package-archive");
                intent.setClipData(ClipData.newRawUri("update", uri));
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getActivity().startActivity(intent);
                JSObject result = new JSObject();
                result.put("needsPermission", false);
                result.put("installerOpened", true);
                call.resolve(result);
            } catch (Exception error) {
                Log.e(TAG, "Could not open package installer", error);
                String detail = error.getMessage();
                call.reject(
                    "Could not open the package installer" + (detail == null ? "" : ": " + detail)
                );
            }
        });
    }

    private void downloadAndInstallBlocking(PluginCall call, String url, String fileName) {
        cancelled.set(false);
        HttpURLConnection connection = null;
        File partFile = new File(updatesDir(), fileName + ".part");
        try {
            URL current = new URL(url);
            for (int redirects = 0; redirects <= MAX_REDIRECTS; redirects++) {
                if (!"https".equalsIgnoreCase(current.getProtocol()) || !isAllowedHost(current.getHost())) {
                    rejectOnUi(call, "Updates can only be downloaded from GitHub", "UNTRUSTED_URL");
                    return;
                }
                connection = (HttpURLConnection) current.openConnection();
                connection.setInstanceFollowRedirects(false);
                connection.setConnectTimeout(CONNECT_TIMEOUT_MS);
                connection.setReadTimeout(READ_TIMEOUT_MS);
                connection.setRequestProperty("Accept", "application/octet-stream");
                connection.setRequestProperty("User-Agent", "Moonship-Notes-Android");

                int status = connection.getResponseCode();
                if (status == 301 || status == 302 || status == 303 || status == 307 || status == 308) {
                    String location = connection.getHeaderField("Location");
                    connection.disconnect();
                    connection = null;
                    if (location == null) {
                        rejectOnUi(call, "The update server redirected without a download link", "DOWNLOAD_FAILED");
                        return;
                    }
                    current = new URL(current, location);
                    continue;
                }
                if (status != 200) {
                    rejectOnUi(call, "The update server answered with HTTP " + status, "DOWNLOAD_FAILED");
                    return;
                }

                long total = connection.getContentLength();
                if (total <= 0) {
                    total = -1;
                }
                long downloaded = 0;
                long lastEmit = 0;
                boolean wasCancelled = false;
                byte[] buffer = new byte[16384];

                try (
                    InputStream input = new BufferedInputStream(connection.getInputStream());
                    FileOutputStream output = new FileOutputStream(partFile, false)
                ) {
                    int read;
                    while ((read = input.read(buffer)) != -1) {
                        if (cancelled.get()) {
                            wasCancelled = true;
                            break;
                        }
                        output.write(buffer, 0, read);
                        downloaded += read;
                        long now = SystemClock.elapsedRealtime();
                        if (now - lastEmit >= 160) {
                            lastEmit = now;
                            int progress = total > 0
                                ? (int) Math.min(100, (downloaded * 100) / total)
                                : -1;
                            notifyProgressOnUi(progress, downloaded, total);
                        }
                    }
                    if (!wasCancelled) output.flush();
                }

                if (wasCancelled) {
                    //noinspection ResultOfMethodCallIgnored
                    partFile.delete();
                    rejectOnUi(call, "Update download cancelled", "CANCELLED");
                    return;
                }
                if (downloaded <= 0) {
                    //noinspection ResultOfMethodCallIgnored
                    partFile.delete();
                    rejectOnUi(call, "The downloaded update file is empty", "DOWNLOAD_FAILED");
                    return;
                }
                if (total > 0 && downloaded < total) {
                    //noinspection ResultOfMethodCallIgnored
                    partFile.delete();
                    rejectOnUi(call, "The download stopped before it finished", "DOWNLOAD_FAILED");
                    return;
                }

                File target = new File(updatesDir(), fileName);
                if (target.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    target.delete();
                }
                if (!partFile.renameTo(target)) {
                    //noinspection ResultOfMethodCallIgnored
                    partFile.delete();
                    rejectOnUi(call, "Could not save the downloaded update", "DOWNLOAD_FAILED");
                    return;
                }

                notifyProgressOnUi(100, downloaded, total > 0 ? total : downloaded);
                installFile(call, target);
                return;
            }
            rejectOnUi(call, "The update download kept redirecting too many times", "DOWNLOAD_FAILED");
        } catch (Exception error) {
            Log.e(TAG, "Update download failed", error);
            //noinspection ResultOfMethodCallIgnored
            partFile.delete();
            String detail = error.getMessage();
            String message = "Download failed" + (detail == null || detail.isEmpty() ? "" : ": " + detail);
            rejectOnUi(call, message, "DOWNLOAD_FAILED");
        } finally {
            if (connection != null) connection.disconnect();
        }
    }
}
