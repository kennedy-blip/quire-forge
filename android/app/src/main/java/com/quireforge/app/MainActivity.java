package com.quireforge.app;

import com.getcapacitor.BridgeActivity;

/**
 * Host activity for the QUIRE-FORGE APK. The web bundle (dist) is packaged in
 * android/app/src/main/assets/public and served through the Capacitor bridge.
 * Native bridges (hub manifest verification, sync flush) stay in their own
 * Java classes so the web bundle never touches Android APIs directly.
 */
public class MainActivity extends BridgeActivity {
}
