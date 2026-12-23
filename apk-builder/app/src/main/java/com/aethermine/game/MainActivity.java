package com.aethermine.game;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.ColorDrawable;
import android.widget.ScrollView;
import android.text.SpannableStringBuilder;
import android.text.Spanned;
import android.text.method.LinkMovementMethod;
import android.text.style.ClickableSpan;
import android.text.style.ForegroundColorSpan;
import android.text.style.StyleSpan;
import android.view.ViewGroup;

import androidx.core.content.FileProvider;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
    private WebView gameView;
    private FrameLayout root;
    private LinearLayout drawer;
    private View dim;
    private View splashOverlay;
    private JSONObject gameInfo = new JSONObject();
    private boolean drawerOpen = false;
    private float downX, downY;

    // Native Lua 5.4.9 bridge. JNI symbols remain bound to
    // com.aethermine.lua.MainActivity exactly as supplied in the Lua Engine ZIP.
    private final class AetherLuaBridge {
        @JavascriptInterface public String run(String source) {
            if (source == null) source = "";
            if (source.length() > 200000) return "ERROR: Script too large.";
            return com.aethermine.lua.MainActivity.runLua(source);
        }
        @JavascriptInterface public String nativeEngineStatus() {
            return com.aethermine.lua.MainActivity.nativeEngineStatus();
        }
        @JavascriptInterface public String runGame(String source) {
            if (source == null) source = "";
            if (source.length() > 200000) return "@PRINT\tERROR: Game script too large.\n";
            return com.aethermine.lua.MainActivity.runLuaGame(source);
        }
        @JavascriptInterface public String frame(String keys) {
            return com.aethermine.lua.MainActivity.gameFrame(keys == null ? "" : keys);
        }
        @JavascriptInterface public String frameInput(String keys, float axisX, float axisY,
                float pointerX, float pointerY, boolean pointerDown, String actions) {
            return com.aethermine.lua.MainActivity.gameFrameInput(
                    keys == null ? "" : keys, axisX, axisY, pointerX, pointerY,
                    pointerDown, actions == null ? "" : actions);
        }
        @JavascriptInterface public void stopGame() {
            com.aethermine.lua.MainActivity.stopLuaGame();
        }
    }

    private String readAssetText(String name) {
        try (InputStream input = getAssets().open(name);
             BufferedReader reader = new BufferedReader(new InputStreamReader(input, StandardCharsets.UTF_8))) {
            StringBuilder out = new StringBuilder();
            String line;
            while ((line = reader.readLine()) != null) out.append(line).append('\n');
            return out.toString();
        } catch (Exception ignored) { return ""; }
    }

    private String info(String key, String fallback) {
        String value = gameInfo.optString(key, "");
        return value == null || value.trim().isEmpty() ? fallback : value;
    }

    private String readRemoteGameUrl() {
        String value = readAssetText("remote-game-url.txt").trim();
        Uri uri = Uri.parse(value);
        if ("https".equalsIgnoreCase(uri.getScheme()) && uri.getHost() != null) return value;
        return null;
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN, WindowManager.LayoutParams.FLAG_FULLSCREEN);
        try { gameInfo = new JSONObject(readAssetText("game-info.json")); } catch (Exception ignored) {}

        root = new FrameLayout(this);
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
        gameView.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                releaseWebGameLoading();
            }
        });
        gameView.setWebChromeClient(new WebChromeClient());
        gameView.addJavascriptInterface(new Object() {
            @JavascriptInterface public void exit() { runOnUiThread(() -> confirmExit()); }
        }, "AetherApp");
        gameView.addJavascriptInterface(new AetherLuaBridge(), "AetherLua");
        root.addView(gameView, new FrameLayout.LayoutParams(-1, -1));

        buildDrawer();
        root.setOnTouchListener((v, event) -> {
            if (event.getAction() == MotionEvent.ACTION_DOWN) {
                downX = event.getX(); downY = event.getY(); return false;
            }
            if (event.getAction() == MotionEvent.ACTION_UP) {
                float dx = event.getX() - downX, dy = event.getY() - downY;
                if (!drawerOpen && downX < dp(28) && dx > dp(75) && Math.abs(dy) < dp(90)) {
                    openDrawer(); return true;
                }
                if (drawerOpen && dx < -dp(55)) { closeDrawer(); return true; }
            }
            return false;
        });
        setContentView(root);

        String remoteUrl = readRemoteGameUrl();
        if (remoteUrl != null) gameView.loadUrl(remoteUrl);
        else gameView.loadUrl("file:///android_asset/game/index.html");
        showSplashOverlay();
        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(this::releaseWebGameLoading, 2000);
    }

    private void releaseWebGameLoading() {
        if (gameView == null) return;
        String js = "(function(){"
            + "function clean(w){try{var d=w.document;if(!d)return;"
            + "var l=d.querySelector('#loading,#loader,#loadingScreen,#loading-screen,.loading-screen,.loading-overlay,.splash-screen');"
            + "if(l){var e=d.querySelector('#err,#error,#errorMessage,.error-message');var m=e&&e.textContent?e.textContent.trim():'';if(!m&&d.querySelector('canvas')&&d.querySelector('script[src*=\"three\"]')&&!(w.THREE))m='Three.js লোড হয়নি। Internet connection পরীক্ষা করে Retry চাপুন.';"
            + "if(m){l.innerHTML='<div style=\\\"max-width:340px;padding:24px;text-align:center;color:#fff;font:14px system-ui;background:#102b45;border:1px solid #426783;border-radius:16px\\\"><b style=\\\"font-size:18px\\\">Game could not start</b><p></p><button onclick=\\\"location.reload()\\\" style=\\\"padding:11px 18px;border:0;border-radius:9px;background:#168bd2;color:white;font-weight:700\\\">Retry</button></div>';"
            + "var p=l.querySelector('p');if(p)p.textContent=m;l.style.cssText='position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 35%,#123d63 0,#07182b 58%,#030b14 100%)';"
            + "}else l.style.setProperty('display','none','important');}"
            + "var fs=d.querySelectorAll('iframe');for(var i=0;i<fs.length;i++){try{if(fs[i].contentWindow)clean(fs[i].contentWindow)}catch(x){}}"
            + "}catch(x){}}clean(window);})();";
        gameView.evaluateJavascript(js, null);
    }

    private void showSplashOverlay() {
        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setGravity(Gravity.CENTER);
        content.setPadding(dp(20), dp(20), dp(20), dp(20));
        GradientDrawable background = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{0xff123d63, 0xff07182b, 0xff030b14});
        background.setGradientType(GradientDrawable.RADIAL_GRADIENT);
        background.setGradientRadius(dp(650));
        background.setGradientCenter(0.5f, 0.35f);
        content.setBackground(background);

        TextView brand = text("AETHER MINE", 30, Color.WHITE, true);
        brand.setLetterSpacing(0.06f);
        brand.setShadowLayer(dp(18), 0, 0, 0x8824a8e8);
        brand.setGravity(Gravity.CENTER);
        content.addView(brand);
        TextView studio = text("CODE STUDIO V3", 12, 0xff9bdcff, false);
        studio.setLetterSpacing(0.32f);
        LinearLayout.LayoutParams sp = new LinearLayout.LayoutParams(-2, -2);
        sp.topMargin = dp(12);
        content.addView(studio, sp);

        View track = new View(this);
        GradientDrawable trackBg = bg(0xff244766, 8);
        track.setBackground(trackBg);
        LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(dp(150), dp(4));
        tp.topMargin = dp(26);
        tp.bottomMargin = dp(12);
        content.addView(track, tp);
        TextView caption = text("GAME LOADING...", 11, 0xffb8cde1, false);
        content.addView(caption);

        splashOverlay = new FrameLayout(this);
        ((FrameLayout) splashOverlay).addView(content, new FrameLayout.LayoutParams(-1, -1));
        root.addView(splashOverlay, new FrameLayout.LayoutParams(-1, -1));
        splashOverlay.setClickable(true);
        splashOverlay.postDelayed(() -> {
            if (splashOverlay != null) {
                root.removeView(splashOverlay);
                splashOverlay = null;
            }
        }, 2000);
    }

    private void confirmExit() {
        if (drawerOpen) closeDrawer();
        new AlertDialog.Builder(this)
                .setMessage("Do you really want to Exit application")
                .setPositiveButton("Yes", (dialog, which) -> {
                    if (gameView != null) gameView.stopLoading();
                    finishAndRemoveTask();
                })
                .setNegativeButton("No", (dialog, which) -> dialog.dismiss())
                .setCancelable(true)
                .show();
    }

    private int dp(float value) { return (int)(value * getResources().getDisplayMetrics().density + 0.5f); }

    private GradientDrawable bg(int color, int radius) {
        GradientDrawable d = new GradientDrawable(); d.setColor(color); d.setCornerRadius(dp(radius)); return d;
    }

    private TextView text(String value, int size, int color, boolean bold) {
        TextView t = new TextView(this); t.setText(value); t.setTextSize(size); t.setTextColor(color);
        if (bold) t.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        return t;
    }

    private void buildDrawer() {
        View edge = new View(this);
        edge.setBackgroundColor(Color.TRANSPARENT);
        FrameLayout.LayoutParams edgeParams = new FrameLayout.LayoutParams(dp(22), -1, Gravity.LEFT);
        root.addView(edge, edgeParams);
        edge.setOnTouchListener((v, event) -> {
            if (event.getAction() == MotionEvent.ACTION_DOWN) { downX = event.getRawX(); downY = event.getRawY(); return true; }
            if (event.getAction() == MotionEvent.ACTION_UP) {
                float dx = event.getRawX() - downX, dy = event.getRawY() - downY;
                if (!drawerOpen && dx > dp(55) && Math.abs(dy) < dp(90)) openDrawer();
                else if (drawerOpen && dx < -dp(45)) closeDrawer();
                return true;
            }
            return true;
        });

        dim = new View(this); dim.setBackgroundColor(0x88000000); dim.setVisibility(View.GONE);
        dim.setOnClickListener(v -> closeDrawer());
        root.addView(dim, new FrameLayout.LayoutParams(-1, -1));

        drawer = new LinearLayout(this); drawer.setOrientation(LinearLayout.VERTICAL);
        drawer.setPadding(dp(18), dp(28), dp(18), dp(20)); drawer.setBackgroundColor(0xff0b2037);
        FrameLayout.LayoutParams panel = new FrameLayout.LayoutParams(Math.min(dp(310), (int)(getResources().getDisplayMetrics().widthPixels * .86)), -1, Gravity.LEFT);
        panel.leftMargin = -dp(340);
        root.addView(drawer, panel);

        LinearLayout header = new LinearLayout(this); header.setGravity(Gravity.CENTER_VERTICAL);
        ImageView icon = new ImageView(this);
        try { icon.setImageDrawable(getPackageManager().getApplicationIcon(getPackageName())); } catch (Exception ignored) {}
        icon.setScaleType(ImageView.ScaleType.CENTER_CROP); icon.setBackground(bg(0xff183b5c, 14));
        LinearLayout.LayoutParams ip = new LinearLayout.LayoutParams(dp(54), dp(54)); ip.rightMargin = dp(12); header.addView(icon, ip);
        header.addView(text(info("name", getString(getApplicationInfo().labelRes)), 18, Color.WHITE, true), new LinearLayout.LayoutParams(0, -2, 1));
        drawer.addView(header);
        View line = new View(this); line.setBackgroundColor(0xff3288b5);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, dp(1)); lp.topMargin=dp(16);lp.bottomMargin=dp(8);drawer.addView(line,lp);

        addAction("↻", "Refresh", () -> { closeDrawer(); if (readRemoteGameUrl()!=null) gameView.loadUrl(readRemoteGameUrl()); else gameView.reload(); });
        addAction("⟳", "Rotate", this::rotateScreen);
        addAction("↗", "Share", this::shareApk);
        addAction("ⓘ", "About", this::showAbout);
        addAction("＋", "Create a New", () -> openWebsite(false));
        addAction("×", "Exit", this::confirmExit);
    }

    private void addAction(String symbol, String label, Runnable action) {
        Button b = new Button(this); b.setAllCaps(false); b.setText(symbol + "     " + label);
        b.setTextSize(15); b.setTextColor(0xffedf7ff); b.setGravity(Gravity.CENTER_VERTICAL | Gravity.LEFT);
        b.setBackgroundColor(Color.TRANSPARENT); b.setOnClickListener(v -> action.run());
        drawer.addView(b, new LinearLayout.LayoutParams(-1, dp(52)));
    }

    private void openDrawer() {
        drawerOpen = true; dim.setVisibility(View.VISIBLE);
        FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) drawer.getLayoutParams(); p.leftMargin = 0; drawer.setLayoutParams(p);
    }

    private void closeDrawer() {
        drawerOpen = false; dim.setVisibility(View.GONE);
        FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) drawer.getLayoutParams(); p.leftMargin = -dp(340); drawer.setLayoutParams(p);
    }

    private void rotateScreen() {
        closeDrawer();
        int current = getResources().getConfiguration().orientation;
        setRequestedOrientation(current == android.content.res.Configuration.ORIENTATION_LANDSCAPE
                ? ActivityInfo.SCREEN_ORIENTATION_PORTRAIT : ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE);
    }

    private void shareApk() {
        closeDrawer();
        try {
            File apk = new File(getApplicationInfo().sourceDir);
            Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", apk);
            Intent share = new Intent(Intent.ACTION_SEND);
            share.setType("application/vnd.android.package-archive");
            share.putExtra(Intent.EXTRA_STREAM, uri);
            share.putExtra(Intent.EXTRA_SUBJECT, info("name", "AETHER MINE Game"));
            share.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(Intent.createChooser(share, "Share APK"));
        } catch (Exception e) {
            new AlertDialog.Builder(this).setMessage("এই ডিভাইসে APK Share করা যায়নি।").setPositiveButton("OK", null).show();
        }
    }

    private void showAbout() {
        closeDrawer();
        String saved = info("savedAt", "");
        String date = saved;
        try {
            java.text.SimpleDateFormat in = new java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", java.util.Locale.US);
            in.setTimeZone(java.util.TimeZone.getTimeZone("UTC"));
            java.util.Date d = in.parse(saved);
            java.text.SimpleDateFormat out = new java.text.SimpleDateFormat("dd MMM yyyy, hh:mm a", java.util.Locale.getDefault());
            date = out.format(d);
        } catch (Exception ignored) {}

        SpannableStringBuilder content = new SpannableStringBuilder();
        appendAboutLine(content, "Description", info("description", "—"), null);
        appendAboutLine(content, "Developer Gmail", info("developerEmail", "—"), null);
        appendAboutLine(content, "Saved Date & Time", date.isEmpty() ? "—" : date, null);
        appendAboutLine(content, "Publishing Game URL", info("publishedUrl", "—"), info("publishedUrl", ""));
        appendAboutLine(content, "Create by", "AETHER MINE", info("website", "https://fx-fackgamer.github.io/aether-mine-code-studio/"));

        TextView body = text(content.toString(), 14, 0xffedf7ff, false);
        body.setText(content);
        body.setMovementMethod(LinkMovementMethod.getInstance());
        body.setTextSize(15);
        body.setLineSpacing(dp(5), 1.0f);
        body.setPadding(dp(18), dp(14), dp(18), dp(14));
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        scroll.addView(body, new ScrollView.LayoutParams(-1, -2));
        AlertDialog dialog = new AlertDialog.Builder(this).setTitle(info("name", "Game")).setView(scroll)
                .setPositiveButton("Close", null).create();
        dialog.setOnShowListener(v -> {
            if (dialog.getWindow() != null) dialog.getWindow().setBackgroundDrawable(new ColorDrawable(0xff102b49));
        });
        dialog.show();
    }

    private void appendAboutLine(SpannableStringBuilder out, String label, String value, String link) {
        int labelStart = out.length();
        out.append(label).append(": ");
        out.setSpan(new StyleSpan(Typeface.BOLD), labelStart, out.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        out.setSpan(new ForegroundColorSpan(0xff8edfff), labelStart, out.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        int start = out.length();
        out.append(value).append("\n\n");
        if (link != null && !link.trim().isEmpty() && !value.equals("—")) {
            out.setSpan(new ClickableSpan() {
                @Override public void onClick(View widget) { openLink(link); }
            }, start, start + value.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        }
    }

    private void openLink(String url) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception ignored) {}
    }

    private void openWebsite(boolean exit) {
        closeDrawer();
        openLink(info("website", "https://fx-fackgamer.github.io/aether-mine-code-studio/"));
        if (exit) finish();
    }

    @Override public void onBackPressed() {
        if (drawerOpen) { closeDrawer(); return; }
        confirmExit();
    }

    @Override protected void onDestroy() {
        if (gameView != null) { gameView.destroy(); gameView = null; }
        super.onDestroy();
    }
}