package com.myfinance.tracker.update;

import static org.junit.Assert.assertEquals;

import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;

import org.junit.Test;

public class ApkDownloaderTest {
    @Test
    public void sha256MatchesKnownContent() throws Exception {
        File file = File.createTempFile("wallet-update", ".apk");
        try (FileOutputStream output = new FileOutputStream(file)) {
            output.write("test apk".getBytes(StandardCharsets.UTF_8));
        }
        try {
            assertEquals(
                "2183b8d680809f991816eb45ba8661c9f686111223fdecc35e1c0cbf56569d96",
                ApkDownloader.sha256(file)
            );
        } finally {
            file.delete();
        }
    }
}
