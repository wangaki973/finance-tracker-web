package com.myfinance.tracker.update;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

public final class ApkDownloader {
    public interface ProgressListener {
        void onProgress(long downloadedBytes, long totalBytes);
    }

    public static final class DownloadedApk {
        public final File file;
        public final String sha256;

        DownloadedApk(File file, String sha256) {
            this.file = file;
            this.sha256 = sha256;
        }
    }

    private static final int BUFFER_SIZE = 32 * 1024;

    public DownloadedApk download(
        String sourceUrl,
        String expectedSha256,
        File cacheDirectory,
        ProgressListener listener
    ) throws IOException {
        URL url = new URL(sourceUrl);
        if (!"https".equalsIgnoreCase(url.getProtocol())) {
            throw new IOException("apk-url-must-use-https");
        }
        if (expectedSha256 == null || !expectedSha256.matches("(?i)^[a-f0-9]{64}$")) {
            throw new IOException("invalid-expected-sha256");
        }
        if (!cacheDirectory.exists() && !cacheDirectory.mkdirs()) {
            throw new IOException("cannot-create-update-cache");
        }

        File partial = new File(cacheDirectory, "wallet-update.apk.part");
        File completed = new File(cacheDirectory, "wallet-update.apk");
        deleteQuietly(partial);
        deleteQuietly(completed);

        HttpURLConnection connection = (HttpURLConnection) url.openConnection();
        connection.setConnectTimeout(15_000);
        connection.setReadTimeout(30_000);
        connection.setInstanceFollowRedirects(true);
        connection.setRequestProperty("Accept", "application/vnd.android.package-archive");

        try {
            int status = connection.getResponseCode();
            if (status < 200 || status >= 300) throw new IOException("apk-download-http-" + status);
            long total = connection.getContentLengthLong();
            long downloaded = 0;
            try (
                BufferedInputStream input = new BufferedInputStream(connection.getInputStream());
                FileOutputStream output = new FileOutputStream(partial)
            ) {
                byte[] buffer = new byte[BUFFER_SIZE];
                int count;
                while ((count = input.read(buffer)) != -1) {
                    output.write(buffer, 0, count);
                    downloaded += count;
                    listener.onProgress(downloaded, total);
                }
                output.getFD().sync();
            }

            String actualSha256 = sha256(partial);
            if (!actualSha256.equalsIgnoreCase(expectedSha256)) {
                deleteQuietly(partial);
                throw new IOException("apk-sha256-mismatch");
            }
            if (!partial.renameTo(completed)) {
                deleteQuietly(partial);
                throw new IOException("cannot-finalize-apk");
            }
            return new DownloadedApk(completed, actualSha256);
        } catch (IOException error) {
            deleteQuietly(partial);
            deleteQuietly(completed);
            throw error;
        } finally {
            connection.disconnect();
        }
    }

    public static String sha256(File file) throws IOException {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            try (FileInputStream input = new FileInputStream(file)) {
                byte[] buffer = new byte[BUFFER_SIZE];
                int count;
                while ((count = input.read(buffer)) != -1) digest.update(buffer, 0, count);
            }
            StringBuilder result = new StringBuilder();
            for (byte value : digest.digest()) result.append(String.format("%02x", value));
            return result.toString();
        } catch (NoSuchAlgorithmException impossible) {
            throw new IOException("sha256-unavailable", impossible);
        }
    }

    private static void deleteQuietly(File file) {
        if (file.exists()) file.delete();
    }
}
