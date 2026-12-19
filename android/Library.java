package io.github.julskazka.mari;
import android.app.*;
import android.content.*;
import android.graphics.*;
import android.net.Uri;
import android.os.*;
import android.view.*;
import android.widget.*;
import android.webkit.*;
import java.io.OutputStream;
import org.json.*;

public final class Library extends Activity {
 static final String HOME="https://julskazka.github.io/mari-library/";
 static final int PAPER=0xfff9dfae, INK=0xff191826;
 WebView web;
 FrameLayout frame;
 ProgressBar progress;
 LinearLayout error;
 ValueCallback<Uri[]> choose;
 byte[] archive;
 boolean failed;
 boolean inside(Uri u){
  if(u==null||!"https".equals(u.getScheme())||!"julskazka.github.io".equals(u.getEncodedAuthority()))return false;
  String p=u.getEncodedPath();
  return "/mari-library/".equals(p)||"/mari-library/index.html".equals(p)||"/mari-library/impressions.html".equals(p);
 }
 void toast(String text){Toast.makeText(this,text,Toast.LENGTH_LONG).show();}
 void load(){web.loadUrl(HOME);}
 void showError(){
  failed=true; progress.setVisibility(View.GONE); error.setVisibility(View.VISIBLE);
 }
 public void onCreate(Bundle state){
  super.onCreate(state);
  getWindow().setStatusBarColor(INK);getWindow().setNavigationBarColor(INK);
  frame=new FrameLayout(this);frame.setBackgroundColor(INK);
  if(Build.VERSION.SDK_INT>=35) frame.setOnApplyWindowInsetsListener((v,w)->{
   android.graphics.Insets in=w.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
   v.setPadding(in.left,in.top,in.right,in.bottom);return WindowInsets.CONSUMED;
  });
  setContentView(frame);
  web=new WebView(this);web.setBackgroundColor(INK);frame.addView(web);
  progress=new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);
  progress.setProgressTintList(android.content.res.ColorStateList.valueOf(PAPER));
  frame.addView(progress,new FrameLayout.LayoutParams(-1,Math.round(4*getResources().getDisplayMetrics().density),Gravity.TOP));
  error=new LinearLayout(this);error.setBackgroundColor(INK);error.setOrientation(LinearLayout.VERTICAL);error.setGravity(Gravity.CENTER);error.setPadding(44,40,44,40);
  TextView info=new TextView(this);info.setTextColor(PAPER);info.setTextSize(21);info.setGravity(Gravity.CENTER);info.setText("Библиотека Мари\n\nНе получилось открыть библиотеку. Проверь интернет и попробуй ещё раз.\n");
  Button retry=new Button(this);retry.setText("Открыть снова");retry.setOnClickListener(v->load());
  error.addView(info);error.addView(retry);error.setVisibility(View.GONE);frame.addView(error);
  WebSettings prefs=web.getSettings();prefs.setJavaScriptEnabled(true);prefs.setDomStorageEnabled(true);
  prefs.setAllowFileAccess(false);prefs.setAllowContentAccess(false);prefs.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
  prefs.setCacheMode(WebSettings.LOAD_DEFAULT);prefs.setSupportMultipleWindows(false);
  web.setWebViewClient(new WebViewClient(){
   public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest req){
    if(!req.isForMainFrame())return false;
    Uri u=req.getUrl();if(inside(u))return false;
    if(req.hasGesture()&&"https".equals(u.getScheme()))try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(ActivityNotFoundException e){toast("Ссылка не открылась");}
    return true;
   }
   public void onPageStarted(WebView w,String url,Bitmap icon){
    failed=false;error.setVisibility(View.GONE);progress.setVisibility(View.VISIBLE);
    if(!inside(Uri.parse(url))){w.stopLoading();showError();}
   }
   public void onReceivedError(WebView w,WebResourceRequest r,WebResourceError e){if(r.isForMainFrame())showError();}
   public void onReceivedHttpError(WebView w,WebResourceRequest r,WebResourceResponse res){if(r.isForMainFrame())showError();}
  });
  web.setWebChromeClient(new WebChromeClient(){
   public void onProgressChanged(WebView w,int n){progress.setProgress(n);progress.setVisibility(n==100||failed?View.GONE:View.VISIBLE);}
   public boolean onShowFileChooser(WebView w,ValueCallback<Uri[]> cb,FileChooserParams p){
    if(!inside(Uri.parse(w.getUrl())))return false;
    if(choose!=null)choose.onReceiveValue(null);choose=cb;
    Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
    String type="*/*";for(String a:p.getAcceptTypes())if(a.contains("image"))type="image/*";
    i.setType(type);
    try{startActivityForResult(i,1);}catch(ActivityNotFoundException ex){choose=null;cb.onReceiveValue(null);}
    return true;
   }
  });
  web.setDownloadListener((url,ua,disp,mime,size)->{
   if(url.startsWith("blob:https://julskazka.github.io/")&&inside(Uri.parse(web.getUrl()))){
    web.evaluateJavascript("window.__mariFile=null;fetch("+JSONObject.quote(url)+").then(r=>r.blob()).then(b=>{let f=new FileReader();f.onload=()=>window.__mariFile=f.result.split(',')[1];f.readAsDataURL(b)})",v->collect(0));
   }
  });
  if(state==null||web.restoreState(state)==null)load();
 }
 void collect(int attempt){
  if(isFinishing()||isDestroyed())return;
  web.evaluateJavascript("window.__mariFile",v->{
   if(v==null||"null".equals(v)){if(attempt<30)web.postDelayed(()->collect(attempt+1),120);else toast("Не удалось загрузить архив");return;}
   try{
    archive=android.util.Base64.decode(v.substring(1,v.length()-1),android.util.Base64.DEFAULT);
    web.evaluateJavascript("delete window.__mariFile",null);
    startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE,"Mari-library.json"),2);
   }catch(Exception e){toast("Не удалось подготовить архив");}
  });
 }
 protected void onActivityResult(int id,int result,Intent i){
  super.onActivityResult(id,result,i);
  Uri uri=result==RESULT_OK&&i!=null?i.getData():null;
  if(uri!=null&&!"content".equals(uri.getScheme()))uri=null;
  if(id==1&&choose!=null){choose.onReceiveValue(uri==null?null:new Uri[]{uri});choose=null;}
  if(id==2){
   if(uri!=null&&archive!=null){
    try(OutputStream stream=getContentResolver().openOutputStream(uri)){stream.write(archive);toast("Архив сохранён");}
    catch(Exception e){toast("Не удалось сохранить архив");}
   }
   archive=null;
  }
 }
 public void onBackPressed(){
  web.evaluateJavascript("(function(){const d=document.querySelector('dialog[open]');if(d){d.close();return true}const b=document.querySelector('#modal-screen.open .close,#impression-dialog:not([hidden]) [data-close]');if(b){b.click();return true}return false})()",r->{
   if(!"true".equals(r)){if(web.canGoBack())web.goBack();else finish();}
  });
 }
 protected void onSaveInstanceState(Bundle b){super.onSaveInstanceState(b);web.saveState(b);}
 protected void onDestroy(){if(choose!=null)choose.onReceiveValue(null);frame.removeView(web);web.destroy();super.onDestroy();}
}