package studio.roama.craft;

import android.app.Activity;
import android.os.Bundle;
import android.net.Uri;
import android.content.Intent;
import android.content.res.Configuration;
import android.view.*;
import android.webkit.*;
import android.util.Log;
import static android.view.KeyEvent.*;
import static android.view.MotionEvent.*;

public final class Main extends Activity {
  private WebView view;
  private static final String ROOT = "file:///android_asset/";
  private boolean tv;
  private String menuUrl;
  private static final String SITE = "https://craft.revision.site";
  private boolean menu, controls;

  private boolean craftPage(String url) {
    return url.startsWith(ROOT) || url.startsWith(SITE + "/app/") ||
      url.startsWith(SITE + "/watch/") || url.startsWith(SITE + "/fly/");
  }
  private void home() {
    view.stopLoading();
    view.loadUrl(menuUrl);
  }
  private void unavailable() {
    android.widget.Toast.makeText(this,"Could not connect. Offline play is available.",1).show();
    view.loadUrl(ROOT + (tv ? "tv.html" : "index.html"));
  }

  public void onCreate(Bundle state) {
    super.onCreate(state);
    tv = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_TYPE_MASK) == Configuration.UI_MODE_TYPE_TELEVISION
      || getPackageManager().hasSystemFeature("android.software.leanback");
    menuUrl = tv ? SITE + "/app/" : ROOT + "index.html";
    view = new WebView(this);
    WebSettings settings = view.getSettings();
    settings.setJavaScriptEnabled(true);
    settings.setDomStorageEnabled(true);
    settings.setMediaPlaybackRequiresUserGesture(false);
    settings.setAllowFileAccess(false);
    settings.setAllowContentAccess(false);
    settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    // Only a copy installed by hand asks about play data: one
    // with no installer, or the system's own for a downloaded file.
    String installer = getPackageManager().getInstallerPackageName(getPackageName());
    boolean test = installer == null || installer.endsWith(".packageinstaller");
    settings.setUserAgentString(settings.getUserAgentString() + (tv ? " CraftTV" : " CraftPhone") + (test ? " CraftTest" : ""));
    view.setSoundEffectsEnabled(false);
    view.setSystemUiVisibility(5894);
    view.setWebViewClient(new WebViewClient() {
      public boolean shouldOverrideUrlLoading(WebView web, WebResourceRequest r) {
        if (!r.isForMainFrame()) return false;
        Uri uri = r.getUrl();
        String url = uri.toString();
        if (!tv && menu && url.equals(SITE + "/app/?browser")) {
          Intent browser = new Intent(Intent.ACTION_VIEW,Uri.parse(SITE + "/app/"));
          try { startActivity(browser); }
          catch (android.content.ActivityNotFoundException e) {
            android.widget.Toast.makeText(Main.this,"Open craft.revision.site/app/ in your browser",1).show();
          }
          return true;
        }
        if (tv && url.equals(SITE + "/tv-offline") && menu) {
          web.loadUrl(ROOT + "tv.html");
          return true;
        }
        if (url.equals(SITE + "/native-menu")) {
          home();
          return true;
        }
        if (url.startsWith(ROOT)) return web.getUrl()==null || !web.getUrl().startsWith(ROOT);
        if (!"https".equals(uri.getScheme()) || uri.getPort()!=-1) return true;
        String host = uri.getHost();
        // Revision's own pages sign a TV or phone in, with a code a signed-in phone approves.
        if ("craft.revision.site".equals(host) || "app.revision.studio".equals(host)) return false;
        android.widget.Toast.makeText(Main.this,"This link is unavailable in Craft",0).show();
        return true;
      }
      public void onPageStarted(WebView web, String url, android.graphics.Bitmap icon) {
        menu=false;
        controls=false;
        hat=0;
      }
      public void onReceivedError(WebView web, WebResourceRequest r, WebResourceError e) {
        if (r.isForMainFrame() && "https".equals(r.getUrl().getScheme()) && e.getErrorCode()!=ERROR_UNSUPPORTED_SCHEME) unavailable();
      }
      public void onReceivedHttpError(WebView web, WebResourceRequest r, WebResourceResponse response) {
        if (r.isForMainFrame() && response.getStatusCode()>=400) unavailable();
      }
      public void onPageFinished(WebView web, String url) {
        if (!url.equals(web.getUrl())) return;
        menu = url.equals(menuUrl);
        controls = craftPage(url);
        if (url.startsWith(SITE + "/app/")) {
          String name = null;
          try {
            name = android.provider.Settings.Global.getString(getContentResolver(), "device_name");
          } catch (SecurityException ignored) {}
          if (name == null || name.trim().isEmpty()) name = android.os.Build.MODEL;
          web.evaluateJavascript("if(location.origin==='" + SITE + "' && location.pathname.startsWith('/app/')) {" +
            "const field=document.getElementById('device-label'); if(field) field.placeholder=" +
            "Array.from(" + org.json.JSONObject.quote(name) + ".trim()).slice(0,32).join('') || field.placeholder;}", null);
        }
        if (menu || url.equals(ROOT + "tv.html")) web.clearHistory();
        Log.i("CraftTV",menu ? "Home" : controls ? "Craft page" : "Account page");
      }
    });
    view.setWebChromeClient(new WebChromeClient());
    setContentView(view);
    view.requestFocus();
    home();
  }

  private void send(String js) { if (controls) view.evaluateJavascript("window."+js, null); }
  public void onBackPressed() {
    if (!controls) { home(); return; }
    view.evaluateJavascript("typeof window.tvBack === 'function' && window.tvBack()",result->{
      if (!"true".equals(result)) {
        if (menu) finish();
        else home();
      }
    });
  }
  public boolean dispatchKeyEvent(KeyEvent e) {
    if (!tv) return super.dispatchKeyEvent(e);
    if (!controls) {
      if (e.getKeyCode()==KEYCODE_BUTTON_B) {
        if (e.getAction()==KeyEvent.ACTION_UP) onBackPressed();
        return true;
      }
      return super.dispatchKeyEvent(e);
    }
    int i;
    switch(e.getKeyCode()) {
      case KEYCODE_BUTTON_A: case KEYCODE_DPAD_CENTER: case KEYCODE_ENTER: i=0; break;
      case KEYCODE_BUTTON_B: i=1; break;
      case KEYCODE_BUTTON_X: i=2; break;
      case KEYCODE_BUTTON_Y: i=3; break;
      case KEYCODE_BUTTON_L1: i=4; break;
      case KEYCODE_BUTTON_R1: i=5; break;
      case KEYCODE_BUTTON_L2: i=6; break;
      case KEYCODE_BUTTON_R2: i=7; break;
      case KEYCODE_BUTTON_SELECT: i=8; break;
      case KEYCODE_BUTTON_START: case KEYCODE_MENU: i=9; break;
      case KEYCODE_BUTTON_THUMBL: i=10; break;
      case KEYCODE_BUTTON_THUMBR: i=11; break;
      case KEYCODE_DPAD_UP: i=12; break;
      case KEYCODE_DPAD_DOWN: i=13; break;
      case KEYCODE_DPAD_LEFT: i=14; break;
      case KEYCODE_DPAD_RIGHT: i=15; break;
      default: return super.dispatchKeyEvent(e);
    }
    if (e.getRepeatCount()==0) send("tvButton?.("+i+","+(e.getAction()==KeyEvent.ACTION_DOWN)+")");
    return true;
  }
  private float axis(MotionEvent e,int code,int alt) {
    if (e.getDevice().getMotionRange(code,e.getSource())!=null) return e.getAxisValue(code);
    if (e.getDevice().getMotionRange(alt,e.getSource())!=null) return e.getAxisValue(alt);
    return -1;
  }
  private int hat;
  private void updateHat(int next) {
    for(int i=0;i<4;i++) {
      int mask=1<<i;
      if (((hat^next)&mask)!=0) send("tvButton?.("+(12+i)+","+((next&mask)!=0)+")");
    }
    hat=next;
  }
  private boolean pending;
  private final float[] axes = new float[6];
  public boolean dispatchGenericMotionEvent(MotionEvent e) {
    if (!tv || !controls || !e.isFromSource(InputDevice.SOURCE_JOYSTICK) || e.getDevice()==null) return super.dispatchGenericMotionEvent(e);
    float x=e.getAxisValue(AXIS_HAT_X), y=e.getAxisValue(AXIS_HAT_Y);
    updateHat((y<-.5?1:y>.5?2:0) | (x<-.5?4:x>.5?8:0));
    axes[0]=e.getAxisValue(AXIS_X); axes[1]=e.getAxisValue(AXIS_Y);
    axes[2]=e.getAxisValue(AXIS_Z); axes[3]=e.getAxisValue(AXIS_RZ);
    axes[4]=axis(e,AXIS_LTRIGGER,AXIS_BRAKE); axes[5]=axis(e,AXIS_RTRIGGER,AXIS_GAS);
    if (!pending) {
      pending=true;
      view.postOnAnimation(()->{
        pending=false;
        if (hasWindowFocus()) send("tvAxes?.("+java.util.Arrays.toString(axes)+")");
      });
    }
    return true;
  }
  public void onWindowFocusChanged(boolean focus) {
    super.onWindowFocusChanged(focus);
    if (!focus) hat=0;
    if (tv && !focus && view!=null) send("tvClear?.()");
  }
  protected void onPause() { view.onPause(); super.onPause(); }
  protected void onResume() { super.onResume(); view.onResume(); }
  protected void onDestroy() {
    ((ViewGroup)view.getParent()).removeView(view);
    view.destroy();
    super.onDestroy();
  }
}
