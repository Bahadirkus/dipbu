package app.dipbu;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.pm.ActivityInfo;
import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Bundle;
import android.os.Environment;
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
        yonAyarla(getResources().getConfiguration());
        bildirimKanallari();
        registerPlugin(DipbuSatinPlugin.class);
        registerPlugin(StoreCartPlugin.class);
        super.onCreate(savedInstanceState);
        SystemBarStyle acik = SystemBarStyle.light(Color.TRANSPARENT, Color.TRANSPARENT);
        EdgeToEdge.enable(this, acik, acik);
        if (getBridge() == null) return;
        // Yazı boyutu iPhone'daki gibi tasarımdaki boyuttur (iPhone uygulama içi sayfaya telefonun yazı ayarını uygulamaz)
        getBridge().getWebView().getSettings().setTextZoom(100);
        getBridge().getWebView().setWebChromeClient(new FotoSecici(getBridge()));
        if (savedInstanceState == null) FotoSecici.cekilenleriSil(getExternalFilesDir(Environment.DIRECTORY_PICTURES));
        FotoSecici.cekilenleriSil(FotoSecici.secilenler(this));   // süresi dolmadan kapatıldıysa kalan geçici kopya

        // Android'in geri tuşu/hareketi: önce açık pencere kapanır ya da önceki sayfaya dönülür (sayfanın kendi geçmişi),
        // geçmiş bitince uygulama kapanmaz, arkaya alınır
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView w = getBridge() == null ? null : getBridge().getWebView();
                // goBack(), dokunulmadan açılmış kayıtları atlayabilir: bildirimden açılan ürünün altındaki Favoriler atlanmasın
                if (w != null && w.canGoBackOrForward(-1)) w.goBackOrForward(-1); else moveTaskToBack(true);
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

    @Override
    public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); yonAyarla(c); }

    // Telefonda dik durur, tablette (ve açılmış katlanır telefonda) döner: iPhone ve iPad ile aynı
    private void yonAyarla(Configuration c) {
        int y = c.smallestScreenWidthDp < 600 ? ActivityInfo.SCREEN_ORIENTATION_PORTRAIT : ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED;
        if (getRequestedOrientation() != y) setRequestedOrientation(y);
    }

    // "dipbu": ekranın üstünde şerit olarak da görünür (iPhone gibi). "dipbu_sessiz": gece gelenler, ses ve şerit yok (tools/feed/bildir.js)
    private void bildirimKanallari() {
        NotificationManager m = getSystemService(NotificationManager.class);
        m.createNotificationChannel(new NotificationChannel("dipbu", "Bildirimler", NotificationManager.IMPORTANCE_HIGH));
        m.createNotificationChannel(new NotificationChannel("dipbu_sessiz", "Gece bildirimleri (sessiz)", NotificationManager.IMPORTANCE_LOW));
    }
}
