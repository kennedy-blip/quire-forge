package com.quireforge.sync;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.List;

/**
 * Native side of the explicit-opt-in sync queue. Posts queued, encrypted
 * envelopes to the relay over HTTPS (loopback exempt). Runs on a background
 * thread and never touches the web bundle; the web side in src/sync/client.js
 * is the authoritative path for app logic.
 */
public final class SyncBridge {
    public static final int CONNECT_TIMEOUT_MS = 15000;
    public static final int READ_TIMEOUT_MS = 30000;

    public static class SyncResult {
        public final int status;
        public final String message;

        public SyncResult(int status, String message) {
            this.status = status;
            this.message = message;
        }
    }

    public static boolean isHttps(String urlString) {
        try {
            URL url = new URL(urlString);
            return "https".equals(url.getProtocol());
        } catch (Exception e) {
            return false;
        }
    }

    public static boolean isLoopback(String urlString) {
        try {
            String host = new URL(urlString).getHost();
            return "localhost".equals(host) || "127.0.0.1".equals(host) || "::1".equals(host);
        } catch (Exception e) {
            return false;
        }
    }

    public static boolean isAuthorizedUrl(String urlString) {
        return isHttps(urlString) || isLoopback(urlString);
    }

    /**
     * Posts one encrypted operations envelope. Returns a SyncResult; callers
     * decide what to do with a failure (never drop silently).
     */
    public static SyncResult postOperation(String relayUrl, String bearerToken, String body) throws IOException {
        if (!isAuthorizedUrl(relayUrl)) {
            return new SyncResult(-1, "SYNC_URL_NOT_AUTHORIZED");
        }
        if (bearerToken == null || bearerToken.length() < 32) {
            return new SyncResult(-1, "SYNC_TOKEN_INVALID");
        }
        URL url = new URL(relayUrl);
        HttpURLConnection connection = (HttpURLConnection) url.openConnection();
        connection.setConnectTimeout(CONNECT_TIMEOUT_MS);
        connection.setReadTimeout(READ_TIMEOUT_MS);
        connection.setRequestMethod("POST");
        connection.setRequestProperty("Authorization", "Bearer " + bearerToken);
        connection.setRequestProperty("Content-Type", "application/json");
        connection.setDoOutput(true);
        try (java.io.OutputStream out = connection.getOutputStream()) {
            if (body != null) out.write(body.getBytes(StandardCharsets.UTF_8));
        }
        int status = connection.getResponseCode();
        String message = null;
        try (BufferedReader in = new BufferedReader(new InputStreamReader(connection.getErrorStream() == null
                ? connection.getInputStream() : connection.getErrorStream(), StandardCharsets.UTF_8))) {
            String line;
            StringBuilder sb = new StringBuilder();
            while ((line = in.readLine()) != null) sb.append(line).append("\n");
            message = sb.toString();
        }
        return new SyncResult(status, message);
    }

    /**
     * Serializes a list of envelope attempts and posts them sequentially.
     * Sequential posting keeps ordering deterministic; never parallel fan-out.
     */
    public static List<SyncResult> flush(String relayUrl, String bearerToken, List<String> envelopes) throws IOException {
        if (envelopes == null) return java.util.Collections.emptyList();
        java.util.List<SyncResult> results = new java.util.ArrayList<>();
        for (String envelope : envelopes) {
            results.add(postOperation(relayUrl, bearerToken, envelope));
        }
        return results;
    }

    private SyncBridge() { }
}
