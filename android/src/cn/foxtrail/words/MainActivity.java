package cn.foxtrail.words;

import android.app.Activity;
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

import java.io.ByteArrayInputStream;
import java.io.IOException;

/** 安卓外壳：用 WebView 打开包里的网页，并替网页放录音、打印、处理返回键。 */
public final class MainActivity extends Activity {
    /** 虚拟网址，不会真的联网；学习记录按这个网址存，改了就读不到旧记录。 */
    private static final String HOME = "https://island.invalid/index.html";
    private WebView browser;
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
