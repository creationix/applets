package studio.roama.craft;

import android.app.Activity;
import android.os.Bundle;
import android.content.Intent;
import android.view.*;
import android.webkit.*;
import android.util.Log;
import static android.view.KeyEvent.*;
import static android.view.MotionEvent.*;

public final class Main extends Activity {
  private WebView view;
  private static final String ROOT = "file:///android_asset/";
  private boolean menu;

  public void onCreate(Bundle state) {
    super.onCreate(state);
    view = new WebView(this);
    WebSettings settings = view.getSettings();
    settings.setJavaScriptEnabled(true);
    settings.setDomStorageEnabled(true);
    settings.setMediaPlaybackRequiresUserGesture(false);
    settings.setAllowFileAccess(false);
    settings.setAllowContentAccess(false);
    settings.setBlockNetworkLoads(true);
    settings.setUserAgentString(settings.getUserAgentString() + " CraftTV");
    view.setSoundEffectsEnabled(false);
    view.setSystemUiVisibility(5894);
    view.setWebViewClient(new WebViewClient() {
      public boolean shouldOverrideUrlLoading(WebView web, WebResourceRequest r) {
        String url = r.getUrl().toString();
        if (url.startsWith(ROOT)) return false;
        if (url.equals("https://craft.revision.site/app/")) {
          Intent browser = new Intent(Intent.ACTION_VIEW,r.getUrl());
          try { startActivity(browser); }
          catch (android.content.ActivityNotFoundException e) {
            android.widget.Toast.makeText(Main.this,"Open craft.revision.site on a browser to play online",1).show();
          }
        }
        return true;
      }
      public void onPageFinished(WebView web, String url) {
        menu = url.endsWith("index.html");
        Log.i("CraftTV", "Opened " + url);
      }
    });
    view.setWebChromeClient(new WebChromeClient(){
      public boolean onConsoleMessage(ConsoleMessage msg){
        Log.i("CraftTV",msg.lineNumber()+" "+msg.message()); return true;
      }
    });
    setContentView(view);
    view.requestFocus();
    view.loadUrl(ROOT + "game.html?blast");
  }

  private void send(String js) { view.evaluateJavascript("window."+js, null); }
  public void onBackPressed() {
    if (menu) finish();
    else send("tvButton?.(16,true)");
  }
  public boolean dispatchKeyEvent(KeyEvent e) {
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
    if (!e.isFromSource(InputDevice.SOURCE_JOYSTICK) || e.getDevice()==null) return super.dispatchGenericMotionEvent(e);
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
    if (!focus && view!=null) send("tvClear?.()");
  }
  protected void onPause() { view.onPause(); super.onPause(); }
  protected void onResume() { super.onResume(); view.onResume(); }
  protected void onDestroy() {
    ((ViewGroup)view.getParent()).removeView(view);
    view.destroy();
    super.onDestroy();
  }
}
