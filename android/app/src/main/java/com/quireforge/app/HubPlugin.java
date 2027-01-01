package com.quireforge.app;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import android.content.Context;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;

/**
 * Native side of the QUIRE-FORGE hub. Reports capability facts from the
 * packaged hub manifest - never invents platform state - and backs the hub
 * verification path in src/apk/hub-runtime.js.
 */
public class HubPlugin extends Plugin {

    @PluginMethod
    public void hubInfo(PluginCall call) {
        Context context = this.getContext();
        JSObject out = new JSObject();
        out.put("appId", "com.quireforge.app");
        out.put("appName", "QUIRE-FORGE");
        out.put("format", "quire-forge-hub");
        try {
            JSONObject manifest = readManifest(context);
            out.put("schemaVersion", manifest.optInt("schemaVersion", 0));
            out.put("assetCount", manifest.optJSONArray("assets") == null ? 0 : manifest.optJSONArray("assets").length());
            out.put("native", true);
            call.resolve(out);
        } catch (IOException | JSONException e) {
            out.put("native", false);
            out.put("error", "HUB_MANIFEST_UNAVAILABLE");
            call.resolve(out);
        }
    }

    @PluginMethod
    public void hubReady(PluginCall call) {
        Context context = this.getContext();
        JSObject out = new JSObject();
        try {
            JSONObject manifest = readManifest(context);
            out.put("ready", true);
            out.put("schemaVersion", manifest.optInt("schemaVersion", 0));
            out.put("assetCount", manifest.optJSONArray("assets") == null ? 0 : manifest.optJSONArray("assets").length());
            call.resolve(out);
        } catch (IOException | JSONException e) {
            out.put("ready", false);
            out.put("error", "HUB_MANIFEST_UNAVAILABLE");
            call.resolve(out);
        }
    }

    private JSONObject readManifest(Context context) throws IOException, JSONException {
        StringBuilder text = new StringBuilder();
        try (InputStream in = context.getAssets().open("hub-manifest.json")) {
            // The hub manifest sits next to the public/ asset directory.
            InputStreamReader reader = new InputStreamReader(in, StandardCharsets.UTF_8);
            BufferedReader buffer = new BufferedReader(reader);
            String line;
            while ((line = buffer.readLine()) != null) text.append(line).append("\n");
        }
        return new JSONObject(text.toString());
    }
}
