package app.dipbu;

import android.graphics.Color;
import android.os.Bundle;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.SystemBarStyle;
import androidx.appcompat.app.AppCompatDelegate;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {

    // Dipbu'nun tasarımı açık renklidir (iOS'ta da öyle sabitlenir). Ekran kurulmadan önce söylenmeli: sonra söylenirse
    // telefon koyu temadayken durum çubuğunun saati ve simgeleri beyaz zeminde beyaz kalır
    static { AppCompatDelegate.setDefaultNightMode(AppCompatDelegate.MODE_NIGHT_NO); }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Dipbu'nun kendi eklentileri (iOS'takilerle aynı ad): uygulama içi satın alma ve mağaza sepeti.
        // Google ve Apple girişi tarayıcı penceresinde (Custom Tab) yapılır, eklenti gerekmez.
        registerPlugin(DipbuSatinPlugin.class);
        registerPlugin(StoreCartPlugin.class);
        super.onCreate(savedInstanceState);
        SystemBarStyle acik = SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT);
        EdgeToEdge.enable(this, acik, acik);
        if (getBridge() == null) return;

        // Android'in geri tuşu/hareketi: önce açık pencere kapanır ya da önceki sayfaya dönülür (sayfanın kendi geçmişi),
        // geçmiş bitince uygulama kapanmaz, arkaya alınır
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView w = getBridge() == null ? null : getBridge().getWebView();
                if (w != null && w.canGoBack()) w.goBack(); else moveTaskToBack(true);
            }
        });

        // Bellek azalınca Android sayfayı çizen süreci kapatabilir; ele alınmazsa bütün uygulama çöker. Ekran yeniden kurulur
        getBridge().addWebViewListener(new WebViewListener() {
            @Override
            public boolean onRenderProcessGone(WebView webView, RenderProcessGoneDetail detail) {
                webView.post(() -> { if (!isFinishing() && !isDestroyed()) recreate(); });
                return true;
            }
        });
    }
}
