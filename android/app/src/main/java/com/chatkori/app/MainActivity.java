package com.chatkori.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.JsResult;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebChromeClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

/** A small Android shell for the deployed Chatকরি web application. */
public class MainActivity extends Activity {
    private static final String SITE_URL = "https://frontend-lake-three-25.vercel.app/";
    private static final String SITE_HOST = "frontend-lake-three-25.vercel.app";
    private WebView webView;
    private View errorView;
    private ProgressBar progress;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(248, 248, 241));

        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        webView.setWebViewClient(new ChatClient());
        webView.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onJsConfirm(WebView view, String url, String message, JsResult result) {
                new AlertDialog.Builder(MainActivity.this).setMessage(message)
                    .setPositiveButton(android.R.string.ok, (dialog, which) -> result.confirm())
                    .setNegativeButton(android.R.string.cancel, (dialog, which) -> result.cancel())
                    .setOnCancelListener(dialog -> result.cancel()).show();
                return true;
            }
        });
        root.addView(webView, new FrameLayout.LayoutParams(-1, -1));

        progress = new ProgressBar(this);
        FrameLayout.LayoutParams spinner = new FrameLayout.LayoutParams(dp(42), dp(42), Gravity.CENTER);
        root.addView(progress, spinner);
        errorView = createErrorView();
        errorView.setVisibility(View.GONE);
        root.addView(errorView, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        if (state == null || webView.restoreState(state) == null) webView.loadUrl(SITE_URL);
    }

    private int dp(int value) { return Math.round(value * getResources().getDisplayMetrics().density); }

    private View createErrorView() {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setGravity(Gravity.CENTER);
        layout.setPadding(dp(32), dp(32), dp(32), dp(32));
        layout.setBackgroundColor(Color.rgb(248, 248, 241));
        TextView title = new TextView(this);
        title.setText(R.string.connection_title);
        title.setTextColor(Color.rgb(32, 58, 44));
        title.setTextSize(22);
        title.setGravity(Gravity.CENTER);
        layout.addView(title);
        TextView message = new TextView(this);
        message.setText(R.string.connection_message);
        message.setTextColor(Color.rgb(89, 109, 94));
        message.setTextSize(15);
        message.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams textParams = new LinearLayout.LayoutParams(-1, -2);
        textParams.setMargins(0, dp(12), 0, dp(20));
        layout.addView(message, textParams);
        Button retry = new Button(this);
        retry.setText(R.string.retry);
        retry.setOnClickListener(v -> { errorView.setVisibility(View.GONE); webView.loadUrl(SITE_URL); });
        layout.addView(retry);
        return layout;
    }

    private class ChatClient extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if ("https".equalsIgnoreCase(uri.getScheme()) && SITE_HOST.equalsIgnoreCase(uri.getHost())) return false;
            if (!request.isForMainFrame()) return true;
            try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
            catch (ActivityNotFoundException e) { Toast.makeText(MainActivity.this, "No app can open this link", Toast.LENGTH_SHORT).show(); }
            return true;
        }

        @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
            progress.setVisibility(View.VISIBLE);
            errorView.setVisibility(View.GONE);
        }

        @Override public void onPageFinished(WebView view, String url) { progress.setVisibility(View.GONE); }

        @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame()) { progress.setVisibility(View.GONE); errorView.setVisibility(View.VISIBLE); }
        }
    }

    @Override public void onBackPressed() {
        if (errorView.getVisibility() == View.VISIBLE) { errorView.setVisibility(View.GONE); webView.loadUrl(SITE_URL); }
        else if (webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override protected void onSaveInstanceState(Bundle state) { super.onSaveInstanceState(state); webView.saveState(state); }
    @Override protected void onDestroy() { webView.destroy(); super.onDestroy(); }
}
