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
import android.text.SpannableStringBuilder;
import android.text.Spanned;
import android.text.method.LinkMovementMethod;
import android.text.style.ClickableSpan;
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
    private JSONObject gameInfo = new JSONObject();
    private boolean drawerOpen = false;
    private float downX, downY;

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
        gameView.setWebViewClient(new WebViewClient());
        gameView.setWebChromeClient(new WebChromeClient());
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
        if (remoteUrl != null) {
            String splash = "<!doctype html><html><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><style>html,body{margin:0;width:100%;height:100%;background:radial-gradient(circle at 50% 35%,#123d63,#07182b 62%,#030b14);color:#fff;font-family:Arial,sans-serif}body{display:grid;place-content:center;text-align:center}.brand{font-size:36px;font-weight:900;letter-spacing:2px;text-shadow:0 0 22px #24a8e888}.studio{margin-top:8px;font-size:12px;color:#9bdcff;letter-spacing:4px}.sub{margin-top:16px;color:#b8cde1;font-size:11px}.bar{height:4px;width:150px;background:#244766;border-radius:8px;margin:18px auto;overflow:hidden}.bar:after{content:'';display:block;width:40%;height:100%;background:#48d7ff;animation:go 1s infinite}@keyframes go{to{transform:translateX(350%)}}</style></head><body><div><div class=\"brand\">AETHER MINE</div><div class=\"studio\">CODE STUDIO V3</div><div class=\"bar\"></div><div class=\"sub\">GAME LOADING</div></div></body></html>";
            gameView.loadDataWithBaseURL("file:///android_asset/", splash, "text/html", "UTF-8", null);
            gameView.postDelayed(() -> gameView.loadUrl(remoteUrl), 650);
        } else {
            gameView.loadUrl("file:///android_asset/game/index.html");
        }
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
        addAction("×", "Exit", () -> openWebsite(true));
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
        body.setPadding(dp(20), dp(12), dp(20), dp(8));
        new AlertDialog.Builder(this).setTitle(info("name", "Game")).setView(body)
                .setPositiveButton("Close", null).show();
    }

    private void appendAboutLine(SpannableStringBuilder out, String label, String value, String link) {
        out.append(label).append(": ");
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
        if (gameView != null && gameView.canGoBack()) gameView.goBack(); else openWebsite(true);
    }

    @Override protected void onDestroy() {
        if (gameView != null) { gameView.destroy(); gameView = null; }
        super.onDestroy();
    }
}
