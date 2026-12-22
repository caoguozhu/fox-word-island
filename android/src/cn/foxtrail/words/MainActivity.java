package cn.foxtrail.words;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** 安卓外壳：用 WebView 打开包里的网页，并替网页放录音、打印、处理返回键。 */
public final class MainActivity extends Activity {
    /** 虚拟网址，不会真的联网；学习记录按这个网址存，改了就读不到旧记录。 */
    private static final String HOME = "https://island.invalid/index.html";
    private static final int SAVE_FILE = 1;
    private static final int OPEN_FILE = 2;
    private static final int MAX_FILE = 20 * 1024 * 1024;
    private WebView browser;
    private boolean pageReady;
    private String importText;
    private MediaPlayer player;

    @Override
    public void onCreate(Bundle state) {
        super.onCreate(state);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        browser = new WebView(this);
        browser.setBackgroundColor(0xFFFCFAF0);
        setContentView(browser);
        // 给状态栏、导航栏留出位置
        browser.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        WebSettings settings = browser.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setTextZoom(100);
        browser.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                pageReady = true;
                deliverImport();
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true; // 不允许跳到别的网页
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                // 只放行两种联网请求：家长通知服务（/fox/v1）和 PushPlus 发送接口
                Uri url = request.getUrl();
                boolean relay = "https".equals(url.getScheme()) && url.getHost() != null
                        && url.getUserInfo() == null && "/fox/v1".equals(url.getEncodedPath())
                        && url.getQuery() == null && url.getFragment() == null;
                if ((relay || "https://www.pushplus.plus/send".equals(url.toString()))
                        && !request.isForMainFrame()
                        && ("POST".equals(request.getMethod()) || "OPTIONS".equals(request.getMethod()))) {
                    return null;
                }
                if (HOME.equals(request.getUrl().toString())) {
                    try {
                        return new WebResourceResponse("text/html", "UTF-8", getAssets().open("index.html"));
                    } catch (IOException ignored) {
                    }
                }
                // 其余一律返回空内容
                return new WebResourceResponse("text/plain", "UTF-8", new ByteArrayInputStream(new byte[0]));
            }
        });
        browser.addJavascriptInterface(new Printer(), "Fox");
        browser.loadUrl(HOME);
    }

    private void releasePlayer() {
        if (player == null) return;
        MediaPlayer old = player;
        player = null;
        old.setOnCompletionListener(null);
        old.setOnPreparedListener(null);
        old.setOnErrorListener(null);
        old.release();
    }

    /** 把播放状态（start / end / error / muted）告诉网页。 */
    private void voiceEvent(int serial, String event) {
        if (isDestroyed()) return;
        browser.evaluateJavascript(
                "window.foxVoiceEvent && window.foxVoiceEvent(" + serial + ",'" + event + "')", null);
    }

    private void playLocal(String name, int serial) {
        releasePlayer();
        if (isDestroyed() || isFinishing()) return;
        if (name == null || !name.matches("(male)?w[0-9]{1,6}")) {
            voiceEvent(serial, "error");
            return;
        }
        try (AssetFileDescriptor file = getAssets().openFd("voice/" + name + ".mp3")) {
            MediaPlayer current = new MediaPlayer();
            player = current;
            current.setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
            current.setDataSource(file.getFileDescriptor(), file.getStartOffset(), file.getLength());
            current.setOnErrorListener((mp, what, extra) -> {
                if (mp == player) {
                    releasePlayer();
                    voiceEvent(serial, "error");
                }
                return true;
            });
            current.setOnCompletionListener(mp -> {
                if (mp == player) {
                    releasePlayer();
                    voiceEvent(serial, "end");
                }
            });
            current.setOnPreparedListener(mp -> {
                if (mp != player) return;
                try {
                    mp.start();
                    voiceEvent(serial, "start");
                    AudioManager audio = (AudioManager) getSystemService(AUDIO_SERVICE);
                    if (audio != null && audio.getStreamVolume(AudioManager.STREAM_MUSIC) == 0) {
                        voiceEvent(serial, "muted");
                    }
                } catch (RuntimeException e) {
                    releasePlayer();
                    voiceEvent(serial, "error");
                }
            });
            current.prepareAsync();
        } catch (IOException | RuntimeException e) {
            releasePlayer();
            voiceEvent(serial, "error");
        }
    }

    /** 要导出的内容先放这里：选保存位置时系统可能关掉本页，放内存里会丢。 */
    private File outbox() {
        return new File(getCacheDir(), "export.json");
    }

    private void tell(String message) {
        Toast.makeText(this, message, Toast.LENGTH_LONG).show();
    }

    private void askWhereToSave(String name, String text) {
        try (OutputStream out = new FileOutputStream(outbox())) {
            out.write(text.getBytes(StandardCharsets.UTF_8));
        } catch (IOException e) {
            tell("手机空间不够，没有导出");
            return;
        }
        launch(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType("application/json").putExtra(Intent.EXTRA_TITLE, name), SAVE_FILE);
    }

    private void launch(Intent intent, int code) {
        try {
            startActivityForResult(intent, code);
        } catch (ActivityNotFoundException e) {
            tell("手机上没有可用的文件管理程序");
        }
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        if (code == SAVE_FILE) {
            if (uri != null) tell(writeTo(uri) ? "备份已保存" : "没有保存成功，请换个位置再导出一次");
            outbox().delete();
        } else if (code == OPEN_FILE && uri != null) {
            importText = readFrom(uri);
            if (importText == null) tell("读不了这个文件");
            else deliverImport();
        }
    }

    private boolean writeTo(Uri uri) {
        try (InputStream in = new FileInputStream(outbox());
             OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
            if (out == null) return false;
            copy(in, out);
            return true;
        } catch (IOException | RuntimeException e) {
            return false;
        }
    }

    private String readFrom(Uri uri) {
        try (InputStream in = getContentResolver().openInputStream(uri)) {
            if (in == null) return null;
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            copy(in, out);
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        } catch (IOException | RuntimeException e) {
            return null;
        }
    }

    private static void copy(InputStream in, OutputStream out) throws IOException {
        byte[] buffer = new byte[8192];
        int total = 0;
        for (int n; (n = in.read(buffer)) > 0; ) {
            total += n;
            if (total > MAX_FILE) throw new IOException("文件太大");
            out.write(buffer, 0, n);
        }
    }

    /** 把选中的备份交给网页核对；网页还没打开好就先等着。 */
    private void deliverImport() {
        if (!pageReady || importText == null) return;
        String text = importText;
        importText = null;
        browser.evaluateJavascript("window.foxImport && window.foxImport(" + JSONObject.quote(text) + ")", null);
    }

    /** 网页里的 window.Fox。 */
    public final class Printer {
        @JavascriptInterface
        public void playWord(String name, int serial) {
            runOnUiThread(() -> playLocal(name, serial));
        }

        @JavascriptInterface
        public void stopVoice() {
            runOnUiThread(MainActivity.this::releasePlayer);
        }

        @JavascriptInterface
        public void saveFile(String name, String text) {
            runOnUiThread(() -> askWhereToSave(name, text));
        }

        @JavascriptInterface
        public void openFile() {
            // 各家文件管理器对 json 的类型标法不一，所以不限类型，由网页核对内容
            runOnUiThread(() -> launch(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), OPEN_FILE));
        }

        @JavascriptInterface
        public void printSheet() {
            runOnUiThread(() -> {
                try {
                    PrintManager manager = (PrintManager) getSystemService(PRINT_SERVICE);
                    manager.print("小狐单词岛练习单", browser.createPrintDocumentAdapter("小狐单词岛练习单"),
                            new PrintAttributes.Builder()
                                    .setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
                } catch (RuntimeException e) {
                    Toast.makeText(MainActivity.this, "未找到可用的系统打印服务", Toast.LENGTH_LONG).show();
                }
            });
        }
    }

    @Override
    public void onBackPressed() {
        // 先问网页能不能退一步；网页说不能，才退出应用
        browser.evaluateJavascript("window.foxBack && window.foxBack()", handled -> {
            if (!"true".equals(handled)) finish();
        });
    }

    @Override
    public void onPause() {
        releasePlayer();
        browser.evaluateJavascript("window.stopVoice && window.stopVoice()", null);
        browser.onPause();
        super.onPause();
    }

    @Override
    public void onResume() {
        super.onResume();
        browser.onResume();
    }

    @Override
    public void onDestroy() {
        releasePlayer();
        browser.destroy();
        super.onDestroy();
    }
}
