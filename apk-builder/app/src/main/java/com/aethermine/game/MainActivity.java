package com.aethermine.game;

import android.app.Activity;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
    private WebView gameView;

    private String readRemoteGameUrl() {
        try (InputStream input = getAssets().open("remote-game-url.txt");
             BufferedReader reader = new BufferedReader(new InputStreamReader(input, StandardCharsets.UTF_8))) {
            String value = reader.readLine();
            if (value == null) return null;
            value = value.trim();
            Uri uri = Uri.parse(value);
            if ("https".equalsIgnoreCase(uri.getScheme()) && uri.getHost() != null) return value;
        } catch (Exception ignored) {
            // No marker means this is a normal bundled HTML/CSS/JS game.
        }
        return null;
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN, WindowManager.LayoutParams.FLAG_FULLSCREEN);

        gameView = new WebView(this);
        gameView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings settings = gameView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(true);
        settings.setSupportMultipleWindows(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        gameView.setWebViewClient(new WebViewClient());
        gameView.setWebChromeClient(new WebChromeClient());
        setContentView(gameView);

        String remoteUrl = readRemoteGameUrl();
        if (remoteUrl != null) {
            String splash = "<!doctype html><html><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><style>html,body{margin:0;width:100%;height:100%;background:#07182b;color:#fff;font-family:Arial,sans-serif}body{display:grid;place-content:center;text-align:center}.brand{font-size:34px;font-weight:900;letter-spacing:3px}.sub{margin-top:14px;color:#9bdcff;letter-spacing:3px}</style></head><body><div class=\"brand\">AETHER MINE</div><div class=\"sub\">GAME LOADING</div></body></html>";
            gameView.loadDataWithBaseURL("file:///android_asset/", splash, "text/html", "UTF-8", null);
            new Handler(Looper.getMainLooper()).postDelayed(() -> {
                if (gameView != null) gameView.loadUrl(remoteUrl);
            }, 750);
        } else {
            gameView.loadUrl("file:///android_asset/game/index.html");
        }
    }

    @Override public void onBackPressed() {
        if (gameView != null && gameView.canGoBack()) gameView.goBack(); else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        if (gameView != null) { gameView.destroy(); gameView = null; }
        super.onDestroy();
    }
}
