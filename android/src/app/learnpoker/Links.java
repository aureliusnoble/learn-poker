package app.learnpoker;

import android.app.Activity;
import android.content.Intent;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Pages inside the app stay in it; any outside link opens in the browser. */
class Links extends WebViewClient {
  private final Activity app;

  Links(Activity app) { this.app = app; }

  @Override
  public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
    if ("file".equals(r.getUrl().getScheme())) return false;
    try { app.startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (Exception e) { }
    return true;
  }
}
