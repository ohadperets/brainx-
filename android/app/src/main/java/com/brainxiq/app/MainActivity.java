package com.brainxiq.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // super.onCreate first: Capacitor swaps the launch (splash) theme for the app theme there.
        // Enabling edge-to-edge before that created the window while the splash theme was still
        // active, so the splash image was painted behind the top bar.
        super.onCreate(savedInstanceState);
        // Android 15+ draws apps edge to edge; Capacitor's SystemBars plugin ("css" insets
        // handling in capacitor.config.json) passes the safe-area sizes to the web layout.
        EdgeToEdge.enable(this);
    }
}
