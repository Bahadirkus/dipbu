package app.dipbu;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.text.TextUtils;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.JsResult;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.SslErrorHandler;
import android.webkit.WebBackForwardList;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.activity.ComponentDialog;
import androidx.activity.OnBackPressedCallback;
import androidx.appcompat.app.AlertDialog;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.JSObject;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONObject;
import org.json.JSONTokener;

/* Mağaza ekranı. Akış iOS'taki StoreCartViewController ile satır satır aynıdır; birinde değişen kural ötekinde de değişir.
   Android'e özgü olanlar:
   - Ayrı bir Activity değil, uygulamanın üstünde tam ekran bir penceredir: ana ekran "singleTask" olduğundan, kullanıcı onay kodu için
     başka uygulamaya geçip simgeden dönünce ayrı Activity kapanır, mağaza sayfası kaybolurdu.
   - Betiklerin haber yolu window.webkit… yerine "dipbuKopru"dur; betikler verilirken adı burada değiştirilir (app.js ve sürücü aynı kalır).
   - Android betiğin söz (Promise) sonucunu beklemez: sonuç da köprüden, denemeye özel rastgele bir anahtarla gelir. */
@SuppressLint("SetJavaScriptEnabled")
final class MagazaEkrani extends ComponentDialog {

    static final class Istek {
        String url, checkout, host, title, cart, fill = "", prep = "", checkoutScript = "", resume = "", izle = "", entry;
        int cover = 45, adim = 4;
        boolean yerinde;
    }
    interface Olay { void gonder(String ad, JSObject veri); }
    private interface Sonuc { void al(String json); }

    private static final String KOPRU = "dipbuKopru";
    private static final String DUR = "try { window.__dipbuStop = 1; sessionStorage.setItem('dipbuStop', '1'); } catch (e) {}";
    private static final String DURMA = "try { delete window.__dipbuStop; sessionStorage.removeItem('dipbuStop'); } catch (e) {}";
    // Gömülü üçüncü taraf içeriklerin "çerezlere ve web sitesi verilerine erişim" isteği sorulmadan reddedilir
    private static final String REDDET = "try{var d=function(){return Promise.reject(new DOMException('denied','NotAllowedError'))};Document.prototype.requestStorageAccess=d;if('requestStorageAccessFor' in Document.prototype){Document.prototype.requestStorageAccessFor=d}}catch(e){}";
    // Belgeye sayfa numarası bir kez yazılır: yeni sayfa açılırken eski belge yanıt verirse (numarası eski) hazır sayılmaz
    private static final String NO_JS = "if(!window.__dipbuSayfa)window.__dipbuSayfa=NO;if(window.__dipbuSayfa!==NO)return '';";
    private static final String HAZIR_JS = "(function(){" + NO_JS + "var n=(performance.getEntriesByType&&performance.getEntriesByType('navigation')[0])||{};var t=n.domContentLoadedEventEnd||0;return location.protocol+' '+document.readyState+' '+(document.body?document.body.childElementCount:0)+' '+(t>0?Math.round(performance.now()-t):-1)})()";

    private final Istek i;
    private final Olay olay;
    private final Handler saat = new Handler(Looper.getMainLooper());
    private final boolean gelistirme;
    private final long basladi = SystemClock.elapsedRealtime();
    private final String taban;      // mağazanın alan adı, www'siz

    private WebView web;
    private LinearLayout hepsi;
    private FrameLayout govde;
    private LinearLayout ust, durumKutu, adres;
    private TextView baslik, adresYazi, durum, devam;
    private ImageView kilit;
    private LinearLayout hataKutu;
    private TextView hataBaslik;
    private int hataEvre = 0, kapakNo = 0;
    private String hataAdres = null;
    private boolean denendi = false, durTemizle = false, kapakDoldu = false;
    private FrameLayout ortu;
    private SepetYukleme yukleme;

    // 0: mağaza sayfası yükleniyor, 1: sepete ekleniyor, 2: ödeme sayfası, 3: otomatik işlem yok
    private int evre = 0;
    private boolean kapandi = false, adimlarBitti = false, yuklemeHata = false, yolda = false;
    private int yuklemeNo = 0, sayfaNo = 0, hazirNo = -1, devamNo = 0, yenidenAc = 0, ilkAc = 0, girisNo = 0;
    private String sonKod = "", fark = "", eksik = "", durumYazi = "", odemeYolu = null, doldur, acikSayfa = null;
    // Sonucu beklenen betik (tek seferde bir tane): anahtarı ve alıcısı
    private String bekleyenAnahtar = null;
    private Sonuc bekleyenSonuc = null;

    MagazaEkrani(Context c, Istek istek, Olay o) {
        super(c, R.style.MagazaEkrani);
        i = istek;
        olay = o;
        doldur = i.fill;
        String h = i.host.toLowerCase(Locale.ROOT);
        taban = h.startsWith("www.") ? h.substring(4) : h;
        gelistirme = (c.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        setCancelable(false);
        kur(c);
    }

    // ---------- Ekran ----------

    private int dp(float v) { return Math.round(v * getContext().getResources().getDisplayMetrics().density); }

    private TextView yazi(Context c, String m, float boy, int renk, boolean kalin) {
        TextView t = new TextView(c);
        t.setText(m);
        t.setTextSize(TypedValue.COMPLEX_UNIT_SP, boy);
        t.setTextColor(renk);
        if (kalin) t.setTypeface(android.graphics.Typeface.create("sans-serif-medium", android.graphics.Typeface.NORMAL));
        return t;
    }

    private void dokunulur(View v) {
        TypedValue t = new TypedValue();
        getContext().getTheme().resolveAttribute(android.R.attr.selectableItemBackgroundBorderless, t, true);
        v.setBackgroundResource(t.resourceId);
        v.setClickable(true);
        v.setFocusable(true);
    }

    private void kur(Context c0) {
        Context c = getContext();
        hepsi = new LinearLayout(c);
        hepsi.setOrientation(LinearLayout.VERTICAL);
        hepsi.setBackgroundColor(Color.WHITE);

        // Üst satır: solda "Kapat", ortada mağaza adı ya da (sayfa açıkken) değiştirilemeyen adres satırı
        FrameLayout bas = new FrameLayout(c);
        TextView kapat = yazi(c, "Kapat", 17, SepetYukleme.VURGU, true);
        kapat.setGravity(Gravity.CENTER);
        kapat.setPadding(dp(16), 0, dp(12), 0);
        kapat.setMinHeight(dp(48));
        dokunulur(kapat);
        kapat.setOnClickListener(v -> kapat());
        baslik = yazi(c, i.title, 17, SepetYukleme.YAZI, true);
        baslik.setGravity(Gravity.CENTER);
        baslik.setSingleLine(true);
        baslik.setEllipsize(TextUtils.TruncateAt.END);
        adres = new LinearLayout(c);
        adres.setGravity(Gravity.CENTER);
        GradientDrawable zemin = new GradientDrawable();
        zemin.setColor(0xFFEFEFF0);
        zemin.setCornerRadius(dp(10));
        adres.setBackground(zemin);
        adres.setPadding(dp(10), 0, dp(10), 0);
        adres.setClickable(true);
        adres.setFocusable(true);
        adres.setOnClickListener(v -> adresGor());
        kilit = new ImageView(c);
        kilit.setImageResource(R.drawable.ic_kilit);
        kilit.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        LinearLayout.LayoutParams kp = new LinearLayout.LayoutParams(dp(13), dp(13));
        kp.setMarginEnd(dp(5));
        adres.addView(kilit, kp);
        adresYazi = yazi(c, "", 15, SepetYukleme.YAZI, false);
        adresYazi.setSingleLine(true);
        adresYazi.setEllipsize(TextUtils.TruncateAt.START);      // uzun adreste asıl alan adı (sonu) hep görünür
        adres.addView(adresYazi);
        adres.setVisibility(View.GONE);
        int yan = dp(84);
        FrameLayout.LayoutParams op = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(36), Gravity.CENTER);
        op.setMargins(yan, 0, yan, 0);
        bas.addView(baslik, op);
        FrameLayout.LayoutParams ap = new FrameLayout.LayoutParams(op);
        bas.addView(adres, ap);
        bas.addView(kapat, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.MATCH_PARENT, Gravity.START));
        ust = new LinearLayout(c);
        ust.setOrientation(LinearLayout.VERTICAL);
        ust.addView(bas, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(52)));

        durumKutu = new LinearLayout(c);
        durumKutu.setGravity(Gravity.CENTER_VERTICAL);
        durumKutu.setPadding(dp(16), 0, dp(8), dp(4));
        durum = yazi(c, "", 15, SepetYukleme.IKINCIL, false);
        durum.setMaxLines(3);
        durum.setEllipsize(TextUtils.TruncateAt.END);
        durum.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        durumKutu.addView(durum, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        devam = yazi(c, "Devam et", 15, SepetYukleme.VURGU, true);
        devam.setGravity(Gravity.CENTER);
        devam.setMinHeight(dp(48));
        devam.setPadding(dp(12), 0, dp(12), 0);
        dokunulur(devam);
        devam.setOnClickListener(v -> devamEt());
        devam.setVisibility(View.GONE);
        durumKutu.addView(devam);
        durumKutu.setVisibility(View.GONE);
        ust.addView(durumKutu, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        hepsi.addView(ust);

        govde = new FrameLayout(c);
        hepsi.addView(govde, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        webKur();

        // Hazırlık bitene kadar mağaza sayfasının üstünü kapatır; kullanıcı sayfaya dokunamaz
        ortu = new FrameLayout(c);
        ortu.setBackgroundColor(Color.WHITE);
        ortu.setClickable(true);
        ortu.setFocusable(true);
        yukleme = new SepetYukleme(c, i.adim);
        FrameLayout.LayoutParams yp = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER);
        yp.setMargins(dp(32), 0, dp(32), dp(40));
        ortu.addView(yukleme, yp);
        govde.addView(ortu, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        hataKur(c);
        setContentView(hepsi);
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Window w = getWindow();
        w.setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
        w.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        WindowCompat.setDecorFitsSystemWindows(w, false);
        w.setStatusBarColor(Color.TRANSPARENT);
        w.setNavigationBarColor(Color.TRANSPARENT);
        WindowInsetsControllerCompat k = WindowCompat.getInsetsController(w, w.getDecorView());
        k.setAppearanceLightStatusBars(true);
        k.setAppearanceLightNavigationBars(true);
        // Durum çubuğu, gezinme çubuğu ve klavye sayfanın üstünü kapatmasın
        ViewCompat.setOnApplyWindowInsetsListener(hepsi, (v, in) -> {
            Insets s = in.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime());
            v.setPadding(s.left, s.top, s.right, s.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        // Hazırlık (~30 sn) sürerken telefon kendi kendine kararıp sayfayı yavaşlatmasın
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        // Geri tuşu: sayfa açıkken mağazanın önceki sayfası, hazırlıkta ya da geçmiş bitince mağaza ekranı kapanır
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                if (ortuAcik() || web == null || !web.canGoBack()) { kapat(); return; }
                // Geride kalan ortaklık sayfası (boş beyaz) atlanır: ya mağazanın önceki sayfasına dönülür ya da pencere kapanır
                WebBackForwardList l = web.copyBackForwardList();
                int son = l.getCurrentIndex(), k = son - 1;
                while (k >= 0 && !magazada(l.getItemAtIndex(k).getUrl())) k--;
                if (k < 0) kapat(); else if (k == son - 1) web.goBack(); else web.goBackOrForward(k - son);
            }
        });

        yukleme.adimaGec(0);
        kapakSuresi();
        web.loadUrl(i.entry != null ? i.entry : i.url);
        girisBekle();
        yavasBak();
        if (!i.izle.isEmpty()) sonra(2000, this::siparisBak);
    }

    // Sayfa kullanıcıya açıkken 2 saniyede bir okunur: ödeme ekranı mı, sipariş onayı mı (assets/siparis-izle.js). Yalnızca okur; mağazanın kendi alan adında çalışır
    private String sonSiparis = "";
    private void siparisBak() {
        sonra(2000, this::siparisBak);
        if (web == null || evre < 2 || ortuAcik() || !magazada(acikSayfa)) return;
        web.evaluateJavascript(i.izle, r -> { if (!kapandi && evre >= 2) siparisHaber(metin(r)); });
    }
    private void siparisHaber(String json) {
        if (json.isEmpty() || json.length() > 200 || json.equals(sonSiparis)) return;
        sonSiparis = json;
        kayit("siparis: " + json);
        olay.gonder("siparis", new JSObject().put("json", json));
    }

    // Bir şey takılırsa kullanıcı kapalı ekranda kalmasın. İlk sayfa hâlâ gelmediyse yükleme kesilmez; süre, sayfa gelince yeniden başlar
    private void kapakSuresi() {
        int no = ++kapakNo;
        kapakDoldu = false;
        kapakBak(no, i.cover * 1000L, Math.min(i.cover, 480 - i.cover) * 1000L);
    }

    // Süre dolduğunda akış hâlâ ilerliyorsa (yavaş internet) yarıda kesilmez: en çok bir o kadar daha, toplam 480 saniyeyi geçmeden beklenir
    private void kapakBak(int no, long sure, long uzatma) {
        sonra(sure, () -> {
            if (no != kapakNo || !ortuAcik() || devamNo != 0) return;
            if (evre == 0) { kapakDoldu = true; if (!hataAcik()) hataGoster("Sayfa geç açılıyor", 0, null); return; }
            if (hataAcik()) return;
            if (evre == 2 && uzatma >= 15000 && SystemClock.elapsedRealtime() - sonHareket < 30000) { kayit("sure uzatildi"); kapakBak(no, 15000, uzatma - 15000); return; }
            birak("Kalan adım sende");
        });
    }

    // ---------- Açılmayan sayfa ----------

    // Sayfa açılmayınca (internet yok, mağaza cevap vermiyor) boş beyaz ekran yerine ne olduğu ve "Yeniden dene" görünür.
    // Ürün ve beden sepet betiğinde durduğu için yeniden denemede kaybolmaz
    private void hataKur(Context c) {
        hataKutu = new LinearLayout(c);
        hataKutu.setOrientation(LinearLayout.VERTICAL);
        hataKutu.setGravity(Gravity.CENTER);
        hataKutu.setBackgroundColor(Color.WHITE);
        hataKutu.setPadding(dp(32), 0, dp(32), dp(80));
        hataKutu.setClickable(true);      // altındaki sayfaya dokunulmaz
        hataBaslik = yazi(c, "", 17, SepetYukleme.YAZI, true);
        hataBaslik.setGravity(Gravity.CENTER);
        hataBaslik.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        TextView alt = yazi(c, "İnternetini kontrol et.", 15, SepetYukleme.IKINCIL, false);
        alt.setGravity(Gravity.CENTER);
        alt.setPadding(0, dp(6), 0, dp(8));
        TextView dene = yazi(c, "Yeniden dene", 17, SepetYukleme.VURGU, true);
        dene.setGravity(Gravity.CENTER);
        dene.setMinHeight(dp(48));
        dene.setPadding(dp(16), 0, dp(16), 0);
        dokunulur(dene);
        dene.setOnClickListener(v -> yenidenDene());
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        hataKutu.addView(hataBaslik, p);
        hataKutu.addView(alt, new LinearLayout.LayoutParams(p));
        hataKutu.addView(dene, new LinearLayout.LayoutParams(p));
        hataKutu.setVisibility(View.GONE);
        govde.addView(hataKutu, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    private boolean hataAcik() { return hataKutu.getVisibility() == View.VISIBLE; }

    private void hataGoster(String m, int nerede, String adresi) {
        kayit("acilmayan sayfa: " + m);
        hataEvre = nerede;
        hataAdres = adresi;
        hataBaslik.setText(m);
        hataKutu.setVisibility(View.VISIBLE);
    }

    // Cevap 20 saniyede gelmezse söylenir; yükleme sürer, sayfa gelirse akış kendiliğinden devam eder
    private void yavasBak() {
        int no = kapakNo, gen = yuklemeNo;
        sonra(20000, () -> {
            if (no != kapakNo || hataAcik()) return;
            if (evre == 0) hataGoster("Sayfa geç açılıyor", 0, null);
            else if (evre == 2 && gen == yuklemeNo) hataGoster("Sayfa geç açılıyor", 2, hataAdres);
        });
    }

    private void yenidenDene() {
        if (kapandi || !hataAcik()) return;
        denendi = true;
        kayit("yeniden dene " + hataEvre);
        // Kullanıcı sayfadaydı: açılmayan sayfa yeniden yüklenir (form kendiliğinden yeniden gönderilmez); sayfa gelince yazı kalkar
        if (hataEvre == 3) { web.reload(); return; }
        hataKutu.setVisibility(View.GONE);
        yuklemeNo++;      // önceki denemenin süreleri bu denemeyi yarıda kesmesin
        sayfaNo++;
        yuklemeHata = false;
        kapakSuresi();
        if (hataEvre == 0) {
            evre = 0;
            girisNo = 0;
            ilkAc = 0;
            yolda = false;
            yukleme.sifirla();
            yukleme.adimaGec(0);
            web.loadUrl(i.entry != null ? i.entry : i.url);
            girisBekle();
        } else {
            // Sepete eklenmiş ürünler durur: açılmayan sayfa yeniden açılır, sürücü kaldığı yerden sürer
            evre = 2;
            yenidenAc = 0;
            durTemizle = true;
            web.loadUrl(hataAdres != null ? hataAdres : i.checkout);
        }
        yavasBak();
    }

    // Ortaklık bağlantısı mağazaya ulaşmazsa (8 saniye ya da yükleme hatası): önce aynı bağlantı bir kez daha açılır, o da olmazsa mağazanın kendi adresi.
    // Mağazaya yönlenmiş ama yavaş açılan sayfa bırakılmaz (yolda: yönlendirmede görülen mağaza adresi; acikSayfa ancak sayfa gelince değişir)
    private void girisBekle() {
        if (i.entry == null || girisNo >= 2) return;
        int no = girisNo;
        sonra(8000, () -> { if (no == girisNo && !yolda && !magazada(acikSayfa)) girisIlerle(); });
    }

    private boolean girisIlerle() {
        if (i.entry == null || kapandi || evre != 0 || girisNo >= 2) return false;
        girisNo++;
        yolda = false;
        kayit(girisNo == 1 ? "ortaklik baglantisi yeniden aciliyor" : "ortaklik baglantisi acilmadi");
        web.loadUrl(girisNo == 1 ? i.entry : i.url);
        girisBekle();
        return true;
    }

    private boolean ortuAcik() { return ortu.getVisibility() == View.VISIBLE; }

    private void sonra(long ms, Runnable is) { saat.postDelayed(() -> { if (!kapandi) is.run(); }, ms); }

    void kapat() {
        if (kapandi) return;
        kapandi = true;
        saat.removeCallbacksAndMessages(null);
        if (web != null) { web.stopLoading(); }
        CookieManager.getInstance().flush();
        try { dismiss(); } catch (Exception e) { /* ekran zaten gitmiş */ }
        if (web != null) { ViewGroup p = (ViewGroup) web.getParent(); if (p != null) p.removeView(web); web.destroy(); web = null; }
        olay.gonder("closed", null);
    }

    // ---------- Sayfa ----------

    private void webKur() {
        web = new WebView(getContext());
        web.setBackgroundColor(Color.WHITE);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setSupportZoom(false);                              // çift dokunuşla ya da yazı alanında yakınlaştırma yok
        s.setSupportMultipleWindows(false);                   // yeni pencere isteyen bağlantı aynı ekranda açılır
        s.setMediaPlaybackRequiresUserGesture(true);          // mağazanın tanıtım videosu kendiliğinden açılmasın
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);      // şifresiz içerik yüklenmez: https sayfada kilit her zaman doğrudur
        s.setGeolocationEnabled(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);

        // Köprü yalnızca mağazanın kendi alan adındaki sayfalara verilir (banka ya da reklam çerçevesi göremez)
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            Set<String> kaynak = new HashSet<>(Arrays.asList("https://" + taban, "https://*." + taban));
            WebViewCompat.addWebMessageListener(web, KOPRU, kaynak, (v, m, kaynakAdres, anaCerceve, yanit) -> { String d = m.getData(); if (d != null) ileti(d); });
        } else {
            web.addJavascriptInterface(new EskiKopru(), KOPRU);
        }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) WebViewCompat.addDocumentStartJavaScript(web, REDDET, Collections.singleton("*"));

        web.setWebViewClient(new Istemci());
        web.setWebChromeClient(new Pencere());
        // Belge (PDF sözleşme gibi) sayfada açılamaz: telefonun tarayıcısına verilir
        web.setDownloadListener((url, ua, cd, tur, boy) -> {
            if (kapandi || ortuAcik() || !url.startsWith("https://")) return;
            try { getContext().startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception e) { soyle("Belge açılamadı"); }
        });
        govde.addView(web, 0, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    }

    /** Çok eski WebView'lar için (alan adı süzgeci olmayan köprü): iletinin geldiği sayfa ana sayfanın adresinden denetlenir */
    private final class EskiKopru {
        @JavascriptInterface public void postMessage(String m) { saat.post(() -> { if (!kapandi && m != null && magazada(acikSayfa)) ileti(m); }); }
    }

    // Betikler yalnızca mağazanın kendi alan adında çalışır (banka ya da başka site açıldığında çalışmaz)
    private boolean magazada(String adresi) {
        if (adresi == null) return false;
        Uri u = Uri.parse(adresi);
        String h = u.getHost();
        if (h == null || !"https".equals(u.getScheme())) return false;
        h = h.toLowerCase(Locale.ROOT);
        return h.equals(taban) || h.endsWith("." + taban);
    }

    private static String kopru(String betik) { return betik.replace("window.webkit.messageHandlers.dipbu.postMessage", "window." + KOPRU + ".postMessage"); }

    private void calistir(String betik) { if (web != null) web.evaluateJavascript(kopru(betik), null); }

    /** Betiği bir "async" işlev gövdesi olarak çalıştırır, döndürdüğü metni verir. Sayfa arada değişirse ya da betik kalırsa boş döner */
    private void sonucAl(String govdesi, Sonuc s) {
        String a = "s" + UUID.randomUUID().toString().replace("-", "");
        bekleyenAnahtar = a;
        bekleyenSonuc = s;
        String son = "window." + KOPRU + ".postMessage('" + a + ":'+";
        calistir("(async function(){" + govdesi + "\n})().then(function(r){" + son + "(typeof r==='string'?r:''))},function(){" + son + "'')});0");
    }

    private void sonucGeldi(String json) {
        Sonuc s = bekleyenSonuc;
        bekleyenSonuc = null;
        bekleyenAnahtar = null;
        if (s != null && !kapandi) s.al(json);
    }

    private final class Istemci extends WebViewClient {
        @Override
        public void onPageStarted(WebView v, String url, Bitmap b) {
            if (kapandi) return;
            sayfaNo++;
            sonHareket = SystemClock.elapsedRealtime();
            yuklemeHata = false;
            v.setVisibility(View.VISIBLE);
            acikSayfa = url;
            if (hataAcik() && evre == 3) { hataKutu.setVisibility(View.GONE); ac(); }      // geç de olsa sayfa geldi
            adresYaz();
            odemedenCikti(url);
            Uri u = Uri.parse(url);
            String q = u.getEncodedQuery();
            kayit("sayfa geldi: " + u.getPath() + (q != null && q.contains("transaction_id=") ? " [takip bilgisi var]" : ""));
            if (bekleyenSonuc != null) sonucGeldi("");      // betiğin çalıştığı sayfa gitti, sonucu artık gelmez
            hazirBak(sayfaNo, SystemClock.elapsedRealtime());
        }

        @Override
        public void onPageFinished(WebView v, String url) {
            if (kapandi) return;
            int no = sayfaNo;
            // Yarıda kesilen yüklemede de çağrılır: belgenin gerçekten bittiği sayfanın kendisinden okunur. Betik o arada gelen yeni sayfada çalışabilir,
            // bu yüzden sayfaya numara yazmaz (yazınca yeni sayfa eskisi sanılıp 12 saniye bekleniyor, sonra boşuna yeniden açılıyordu)
            v.evaluateJavascript("(function(){if(window.__dipbuSayfa&&window.__dipbuSayfa!==" + no + ")return '';return location.protocol+' '+document.readyState})()", r -> { if (!kapandi && no == sayfaNo && !yuklemeHata && "\"https: complete\"".equals(r)) sayfaHazir(no); });
        }

        @Override
        public void doUpdateVisitedHistory(WebView v, String url, boolean yeniden) {
            // Sayfa yenilenmeden değişen yol (aynı alan adı): tam adres güncel kalsın
            if (kapandi || acikSayfa == null || url == null) return;
            Uri a = Uri.parse(acikSayfa), y = Uri.parse(url);
            if (TextUtils.equals(a.getHost(), y.getHost()) && TextUtils.equals(a.getScheme(), y.getScheme())) { acikSayfa = url; adresYaz(); odemedenCikti(url); }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            String s = u.getScheme() == null ? "" : u.getScheme().toLowerCase(Locale.ROOT);
            // Ortaklık bağlantısı FLO'nun http adresine yönlendiriyor; Android şifresiz sayfayı açmaz. Aynı adres (takip bilgisiyle) https açılır
            if ("http".equals(s) && r.isForMainFrame()) {
                String g = "https" + u.toString().substring(4);
                if (magazada(g)) { yolda = true; kayit("http yerine https: " + u.getPath()); v.loadUrl(g); return true; }
            }
            if (r.isForMainFrame() && magazada(u.toString())) yolda = true;
            return !Arrays.asList("https", "http", "about", "blob", "data").contains(s);
        }

        @Override
        public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) { if (r.isForMainFrame()) hata(e.getErrorCode() + " " + e.getDescription(), r.getUrl().toString()); }

        @Override
        public void onReceivedSslError(WebView v, SslErrorHandler h, SslError e) {
            h.cancel();      // geçersiz sertifikalı sayfa hiç açılmaz
            if (e.getUrl() != null && e.getUrl().equals(v.getUrl())) hata("sertifika " + e.getPrimaryError(), e.getUrl());
        }

        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            // Bellek azalınca sayfayı çizen süreç kapanır; ele alınmazsa uygulama çöker. Ana ekran da yeniden kurulacağı için pencere kapanır
            kayit("sayfa sureci kapandi");
            saat.post(MagazaEkrani.this::kapat);
            return true;
        }
    }

    private void hata(String neden, String adresi) {
        if (kapandi) return;
        kayit("yukleme hatasi: " + neden);
        yuklemeHata = true;
        // Android'in İngilizce hata sayfası (uzun adresle) gösterilmez: yerine ortada "Sayfa açılamadı" ve "Yeniden dene"
        web.setVisibility(View.INVISIBLE);
        adresGoster(false);
        if (i.entry != null && evre == 0 && girisNo < 2 && !magazada(adresi)) {
            int g = girisNo;
            sonra(300, () -> { if (g == girisNo) girisIlerle(); });      // hata sayfası yerleşsin, yeni yüklemeyi kesmesin
            return;
        }
        // Mağaza hemen ardından başka bir sayfa açabiliyor (Sporthink): 6 saniye içinde sayfa gelirse akış sürer, gelmezse durulur
        int no = yuklemeNo;
        sonra(denendi ? 1000 : 6000, () -> {
            if (no != yuklemeNo || !yuklemeHata) return;
            int nerede = evre == 0 || evre == 2 ? evre : 3;
            if (nerede == 3) { if (evre == 1) dur(); ac(); } else if (nerede == 2) dur();
            hataGoster("Sayfa açılamadı", nerede, adresi);
        });
    }

    private final class Pencere extends WebChromeClient {
        @Override
        public boolean onJsAlert(WebView v, String url, String m, JsResult r) { return sor(m, r, false); }
        @Override
        public boolean onJsConfirm(WebView v, String url, String m, JsResult r) { return sor(m, r, true); }
        // "Sayfadan ayrılmak istiyor musun?" sorusu akışı kilitler; sorulmaz
        @Override
        public boolean onJsBeforeUnload(WebView v, String url, String m, JsResult r) { r.confirm(); return true; }

        private boolean sor(String m, JsResult r, boolean secmeli) {
            if (kapandi) { r.cancel(); return true; }
            AlertDialog.Builder b = new AlertDialog.Builder(getContext()).setTitle(i.title).setMessage(m).setCancelable(false).setPositiveButton("Tamam", (d, w) -> r.confirm());
            if (secmeli) b.setNegativeButton("Vazgeç", (d, w) -> r.cancel());
            b.show();
            return true;
        }
    }

    // Mağaza sayfasında arkadaki tek bir istek bitmeyince "sayfa bitti" haberi geç gelir ya da hiç gelmez (JeansLab).
    // Beklenmez: sayfa yarım saniyede bir yoklanır; belge okunmuş ve sayfanın kendi betikleri çalışmışsa hazır sayılır
    private void hazirBak(int no, long ilk) {
        if (SystemClock.elapsedRealtime() - ilk >= 240000) return;
        sonra(500, () -> {
            if (no != sayfaNo || hazirNo == no || web == null || !(evre == 0 || evre == 2)) return;
            // Numara yalnızca eski sayfa henüz kapanmadıysa ayırt etmek içindir: 3 saniye sonra ekrandaki sayfa bu sayfadır
            boolean kesin = SystemClock.elapsedRealtime() - ilk >= 3000;
            web.evaluateJavascript((kesin ? HAZIR_JS.replace(NO_JS, "window.__dipbuSayfa=NO;") : HAZIR_JS).replace("NO", "" + no), r -> {
                if (kapandi || no != sayfaNo || hazirNo == no) return;
                String[] p = metin(r).split(" ");
                double sure = (SystemClock.elapsedRealtime() - ilk) / 1000.0;
                boolean sayfa = p.length > 3 && "https:".equals(p[0]);      // hata sayfasında (chrome-error:) betik çalışmaz
                String hal = sayfa ? p[1] : "";
                boolean dolu = sayfa && !"0".equals(p[2]), okunuyor = hal.isEmpty() || "loading".equals(hal);
                int dcl = -1;
                if (sayfa) try { dcl = Integer.parseInt(p[3]); } catch (NumberFormatException e) { dcl = -1; }
                // Açılış sayfasında düğmeye basılmaz: betiklerinin çalışması yeter, 4 saniyeden sonra gövdenin gelmesi yeter.
                // Öbür sayfalarda düğmeler bağlansın diye betiklerden sonra 1 saniye daha verilir; ölçüm yoksa 6 saniye beklenir
                boolean hazir = sayfa && (evre == 0 ? (dcl >= 0 || (sure >= 1 && !okunuyor) || (sure >= 4 && dolu)) : (dcl >= 1000 || (sure >= 6 && !okunuyor)));
                if (hazir) { kayit("sayfa erken hazir (" + hal + ")"); sayfaHazir(no); }
                else if (evre == 0 && sure >= 12 && okunuyor && !yuklemeHata && magazada(acikSayfa)) {
                    // İlk sayfa gövdesiz takıldı (JeansLab 150 saniye beyaz kaldı): o anki adres (ortaklık bilgisiyle) en çok iki kez yeniden açılır, yine gelmezse beklenmez
                    if (ilkAc < 2) { ilkAc++; kayit("ilk sayfa takildi, yeniden aciliyor"); web.loadUrl(acikSayfa); }
                    else {
                        // Yükleme kesilmez (JeansLab 66. saniyede açıldı): söylenir, yoklama sürer
                        if (!hataAcik()) hataGoster("Sayfa geç açılıyor", 0, null);
                        hazirBak(no, ilk);
                    }
                }
                else if (evre == 2 && sure >= (dolu ? 25 : 12) && okunuyor && !yuklemeHata && yenidenAc < 2 && magazada(acikSayfa)) {
                    // Belge 12 saniyedir (gövdesi gelmeye başladıysa 25 saniyedir) okunamıyor: aynı adres bir kez daha açılır. Düz adres açılışıdır, form yeniden gönderilmez
                    yenidenAc++;
                    sonHareket = SystemClock.elapsedRealtime();      // bekleme yeni denemeden sayılır
                    kayit("sayfa takildi, yeniden aciliyor");
                    web.loadUrl(acikSayfa);
                } else hazirBak(no, ilk);
            });
        });
    }

    private static String metin(String jsSonuc) {
        try { Object o = new JSONTokener(jsSonuc == null ? "null" : jsSonuc).nextValue(); return o instanceof String ? (String) o : ""; } catch (Exception e) { return ""; }
    }

    private void sayfaHazir(int no) {
        if (kapandi || hazirNo == no) return;      // aynı yükleme iki kez işlenmez
        hazirNo = no;
        int gen = ++yuklemeNo;
        Uri u = Uri.parse(acikSayfa == null ? "" : acikSayfa);
        kayit("sayfa: " + u.getHost() + u.getPath());
        if (!magazada(acikSayfa)) {
            // Mağaza dışı bir sayfa (ortaklık yönlendirmesi olabilir): birkaç saniye sonra hâlâ oradaysak ekranı aç
            if (evre >= 2) sonra(6000, () -> { if (gen == yuklemeNo && !magazada(acikSayfa)) { dur(); ac(); } });
            return;
        }
        if (!i.prep.isEmpty()) calistir(i.prep);
        if (evre == 0 || evre == 2) hataKutu.setVisibility(View.GONE);
        if (evre == 0) { if (kapakDoldu) kapakSuresi(); evre = 1; sepeteEkle(); }
        else if (evre == 2) surucuBaslat();
    }

    // ---------- Akış ----------

    // Ekran kullanıcıya açılınca otomatik işlem tamamen biter: sayfada çalışan sürücüye dur denir, yeni sayfalarda betik çalışmaz
    private void dur() { evre = 3; calistir(DUR); }

    private void birak(String m) { dur(); soyle(m); ac(); }

    private void sepeteEkle() {
        yukleme.adimaGec(0);
        calistir(DURMA);
        sonucAl(i.cart, json -> {
            int eklenen = 0, hepsiSayi = 0;
            try {
                JSONObject o = new JSONObject(json);
                JSONArray l = o.getJSONArray("items");
                hepsiSayi = l.length();
                for (int k = 0; k < l.length(); k++) if (l.getJSONObject(k).optBoolean("ok")) eklenen++;
                String f = o.optString("fark", "");
                fark = f.length() > 120 ? f.substring(0, 120) : f;
                // Ürünlerin bir kısmı sepete girmediyse hangisi olduğu: ödemeden önce görülsün diye durum yazısının altında hep durur
                if (eklenen > 0 && eklenen < hepsiSayi) {
                    JSONObject y = null;
                    for (int k = 0; k < l.length() && y == null; k++) if (!l.getJSONObject(k).optBoolean("ok")) y = l.getJSONObject(k);
                    String ad = y.optString("n", ""), beden = y.optString("sz", "");
                    eksik = hepsiSayi - eklenen > 1 || ad.isEmpty() ? (hepsiSayi - eklenen) + " ürün sepete eklenemedi"
                        : "Eklenemedi: " + ad.substring(0, Math.min(ad.length(), 50)) + (beden.isEmpty() ? "" : " (" + beden.substring(0, Math.min(beden.length(), 12)) + ")");
                    soyle("");
                }
            } catch (Exception e) { json = ""; }
            olay.gonder("cart", new JSObject().put("json", json));
            kayit("sepet: " + json);
            if (eklenen > 0) { kayit("eklendi: " + eklenen + "/" + hepsiSayi); odemeyeGec(); }
            else birak("Ürünler eklenemedi");
        });
    }

    // Üyeliksiz giriş, adres ve kargo adımları mağazanın kendi adresleri üzerinden tamamlanır; sonra ödeme sayfası açılır
    private void odemeyeGec() {
        if (i.yerinde) { evre = 2; surucuBaslat(); return; }
        if (i.checkoutScript.isEmpty()) { evre = 2; web.loadUrl(i.checkout); return; }
        yukleme.adimaGec(2);
        sonucAl(i.checkoutScript, json -> {
            try { adimlarBitti = new JSONObject(json).optBoolean("done"); } catch (Exception e) { adimlarBitti = false; }
            kayit("odeme: " + json);
            olay.gonder("checkout", new JSObject().put("json", json));
            evre = 2;
            web.loadUrl(i.checkout);
        });
    }

    // Sürücüyü sayfada başlatır. Adımlar sürerken sayfa kapalı kalır; 40 saniye hiçbir ilerleme olmazsa ekran açılır
    private void surucuBaslat() {
        int gen = yuklemeNo;
        sonHareket = SystemClock.elapsedRealtime();
        doldurmaBaslat();
        hareketBak(gen, devamNo, 40000);
    }

    // İlerleme: yeni sayfanın gelmesi ya da sürücünün yeni adıma geçmesi. Yavaş internette sayfa hâlâ yükleniyorsa 75 saniye beklenir
    // (Colin's: süre önceki sayfadan sayıldığı için geç gelen tek sayfa bütün sepeti durduruyordu). Bütün akışın sınırı kapakSuresi'dir
    private long sonHareket = 0;
    private void hareketBak(int gen, int no, long sinir) {
        sonra(2000, () -> {
            if (gen != yuklemeNo || no != devamNo || evre != 2) return;
            boolean yukleniyor = hazirNo != sayfaNo || web.getProgress() < 100;
            if (SystemClock.elapsedRealtime() - sonHareket >= (yukleniyor ? Math.max(sinir, 75000) : sinir)) birak("Kalan adım sende");
            else hareketBak(gen, no, sinir);
        });
    }

    private void doldurmaBaslat() {
        if (doldur.isEmpty()) { birak("Bilgilerini gir"); return; }
        if (adimlarBitti) yukleme.adimaGec(3);
        if (durTemizle) { durTemizle = false; calistir(DURMA); }
        calistir(doldur);
    }

    // "Devam et": kullanıcı kendi adımını (giriş, onay kodu, beden seçimi) bitirince sürücü kaldığı yerden sürer; uygulama o adımı atlamaz
    private void devamEt() {
        if (kapandi || evre != 3 || i.resume.isEmpty() || !magazada(acikSayfa)) return;
        devamNo++;
        yuklemeNo++;      // durmadan önceki sayfanın 40 saniyelik süresi, sürdürülen akışı yarıda kesmesin
        doldur = i.resume.replace("DEVAM_NO", "d" + devamNo);
        devam.setVisibility(View.GONE);
        klavyeKapat();
        int adimNo = "sec".equals(sonKod) ? 0 : "login".equals(sonKod) ? 1 : 2;
        sonKod = "";
        adimlarBitti = false;
        yukleme.sifirla();
        yukleme.adimaGec(adimNo);
        durumKutu.setVisibility(View.GONE);
        adresGoster(false);
        ortu.animate().cancel();
        ortu.setAlpha(1);
        ortu.setVisibility(View.VISIBLE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        evre = 2;
        kayit("devam " + devamNo);
        web.evaluateJavascript(DURMA, r -> {
            if (kapandi || evre != 2) return;
            doldurmaBaslat();
            int gen = yuklemeNo, no = devamNo;
            sonHareket = SystemClock.elapsedRealtime();
            hareketBak(gen, no, 60000);
        });
    }

    private void klavyeKapat() { WindowCompat.getInsetsController(getWindow(), hepsi).hide(WindowInsetsCompat.Type.ime()); }

    // Kullanıcının bir adımı kaldıysa: "Devam et" düğmesi varsa ne yapacağı da yazılır
    private String devamli(String m) { return i.resume.isEmpty() ? m : m + ", sonra Devam et"; }

    private static final List<String> ACIKLAYAN = Arrays.asList("login", "self", "stuck", "cart", "sec", "bos");

    private void ileti(String kod) {
        if (kapandi) return;
        if (bekleyenAnahtar != null && kod.startsWith(bekleyenAnahtar + ":")) { sonucGeldi(kod.substring(bekleyenAnahtar.length() + 1)); return; }
        // Sürücünün ölçüm kaydı: ekrana yazılmaz, son kodu değiştirmez
        if (kod.startsWith("log:")) { kayit("adim: " + kod.substring(4)); return; }
        // Sayfadan yalnızca bilinen kısa kodlar kabul edilir; sayfanın gönderdiği metin ekrana yazılmaz
        if (evre != 2) return;
        if (kod.startsWith("res:")) { olay.gonder("cart", new JSObject().put("json", kod.substring(4))); return; }
        String once = sonKod;
        sonKod = kod;
        if (!kod.equals(once) || "add".equals(kod)) sonHareket = SystemClock.elapsedRealtime();
        // "manual" her devirde ayrıca gönderilir; daha açıklayıcı bir ileti yazıldıysa onu ezmez
        if ("manual".equals(kod) && ACIKLAYAN.contains(once)) { sonKod = once; dur(); ac(); return; }
        switch (kod) {
            case "add": yukleme.adimaGec(0); break;
            case "tocart": yukleme.adimaGec(1); break;
            case "guest": case "addr": case "addrsel": yukleme.adimaGec(2); break;
            case "ship": yukleme.adimaGec(3); break;
            case "login": birak(devamli("Giriş yap")); break;
            case "sec": birak(devamli("olcu".equals(once) ? "Ölçünü seç" : "Bedenini seç")); break;
            case "self": birak("Bilgilerini gir"); break;
            case "cart": birak(i.resume.isEmpty() ? "Ürünlerin sepette" : devamli("Sepetini kontrol et")); break;
            case "stuck": case "manual": birak("Kalan adım sende"); break;
            case "bos": birak("Ürün eklenemedi"); break;   // sepet boş: sürdürülecek adım yok
            case "pay": odemeYolu = fark.isEmpty() ? yol(acikSayfa) : null; birak(fark.isEmpty() ? "Ödemeye hazır" : fark); siparisHaber("{\"d\":\"odeme\"}"); break;
            default: break;
        }
    }

    // "Ödemeye hazır" yazısı kart ekranına aittir: mağazanın sepetine geri dönülünce kalkar
    private static String yol(String adresi) { return adresi == null ? null : Uri.parse(adresi).getPath(); }
    private void odemedenCikti(String adresi) {
        if (odemeYolu == null || TextUtils.equals(odemeYolu, yol(adresi))) return;
        odemeYolu = null; soyle("");
    }

    /** Hazırlık ekranını kaldırır, sayfayı kullanıcıya açar */
    private void ac() {
        // Ödeme ekranına ulaşıldıysa ya da ürün hiç eklenemediyse sürdürülecek bir şey yoktur
        devam.setVisibility(i.resume.isEmpty() || evre != 3 || "pay".equals(sonKod) || "bos".equals(sonKod) || sonKod.isEmpty() ? View.GONE : View.VISIBLE);
        if (!ortuAcik()) return;
        kayit("BITTI " + sonKod);
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        Runnable is = () -> {
            if (kapandi || evre == 2) return;      // arada "Devam et"e basıldı
            durumKutu.setVisibility(durum.length() == 0 ? View.GONE : View.VISIBLE);
            adresGoster(true);
            ortu.animate().alpha(0).setDuration(300).withEndAction(() -> { if (ortu.getAlpha() == 0) ortu.setVisibility(View.GONE); });
        };
        // Halka yalnızca ödeme (ya da istenen dolu sepet) ekranına gerçekten varıldıysa tamamlanır
        if ("pay".equals(sonKod) || ("cart".equals(sonKod) && i.adim == 2)) yukleme.bitir(is); else is.run();
    }

    // Kısa durum yazısı: yalnızca ekran kullanıcıya açıkken görünür. Hazırlıkta adım başlıkları yeter
    private void soyle(String m) {
        kayit("durum: " + m);
        durumYazi = m;
        String tam = eksik.isEmpty() ? m : m.isEmpty() ? eksik : m + "\n" + eksik;
        durum.setText(tam);
        if (!ortuAcik()) durumKutu.setVisibility(tam.isEmpty() ? View.GONE : View.VISIBLE);
    }

    // ---------- Adres satırı ----------

    private boolean guvenli() { return acikSayfa != null && acikSayfa.startsWith("https://") && !yuklemeHata; }

    private void adresGoster(boolean acik) {
        boolean g = acik && !yuklemeHata && acikSayfa != null && !TextUtils.isEmpty(Uri.parse(acikSayfa).getHost());
        adres.setVisibility(g ? View.VISIBLE : View.GONE);
        baslik.setVisibility(g ? View.INVISIBLE : View.VISIBLE);
    }

    private void adresYaz() {
        String h = acikSayfa == null ? null : Uri.parse(acikSayfa).getHost();
        if (TextUtils.isEmpty(h)) return;
        h = h.toLowerCase(Locale.ROOT);
        if (h.startsWith("www.")) h = h.substring(4);
        boolean g = guvenli();
        kilit.setVisibility(g ? View.VISIBLE : View.GONE);
        adresYazi.setText(g ? h : "Güvenli değil: " + h);
        adres.setContentDescription((g ? "Güvenli bağlantı, " : "Güvenli olmayan bağlantı, ") + h);
        if (!ortuAcik()) adresGoster(true);
    }

    private void adresGor() {
        if (kapandi || acikSayfa == null) return;
        String t = acikSayfa.length() > 300 ? acikSayfa.substring(0, 300) + "…" : acikSayfa;
        new AlertDialog.Builder(getContext()).setTitle(guvenli() ? "Güvenli bağlantı" : "Güvenli olmayan bağlantı").setMessage(t).setPositiveButton("Tamam", null).show();
    }

    // Ölçüm kaydı: yalnızca geliştirme derlemesinde yazılır (geçen süre + olay); biçimi iOS'takiyle aynıdır
    private void kayit(String m) {
        if (gelistirme) Log.i("DIPBU-KAYIT", String.format(Locale.ROOT, "%.1f %s", (SystemClock.elapsedRealtime() - basladi) / 1000.0, m.length() > 1500 ? m.substring(0, 1500) : m));
    }
}
