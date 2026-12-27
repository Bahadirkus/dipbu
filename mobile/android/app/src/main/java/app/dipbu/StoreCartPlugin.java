package app.dipbu;

/* Mağaza sepeti (iOS'taki StoreCart eklentisinin Android karşılığı: mobile/ios/App/App/CapacitorView.swift).
   Mağazanın kendi sitesini uygulama içinde açar; Dipbu'nun verdiği betik o sayfada çalışır: ürünleri mağazanın sepetine ekler,
   sonra ödeme sayfasına geçer ve kayıtlı adresi boş alanlara yazar. Ödeme yapılmaz, kart bilgisi kullanıcıdadır.
     open({ url, checkout, cart, title, fill, prep, checkoutScript, entry, cover, adim, resume, yerinde, izle }) · close()
     olaylar: "cart" { json }, "checkout" { json }, "siparis" { json }, "closed"
   Ekranın kendisi: MagazaEkrani. */

import android.net.Uri;
import android.webkit.CookieManager;
import android.webkit.WebStorage;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.webkit.WebStorageCompat;
import androidx.webkit.WebViewFeature;
import java.util.ArrayDeque;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "StoreCart")
public class StoreCartPlugin extends Plugin {
    private MagazaEkrani acik;

    @PluginMethod
    public void open(PluginCall call) {
        MagazaEkrani.Istek i = new MagazaEkrani.Istek();
        i.url = call.getString("url", "");
        i.checkout = call.getString("checkout", "");
        i.cart = call.getString("cart", "");
        Uri u = Uri.parse(i.url), c = Uri.parse(i.checkout);
        i.host = u.getHost();
        if (!"https".equals(u.getScheme()) || i.host == null || !"https".equals(c.getScheme()) || !i.host.equals(c.getHost()) || i.cart.isEmpty()) {
            call.reject("Eksik ya da geçersiz bilgi");
            return;
        }
        i.title = call.getString("title", i.host);
        i.fill = call.getString("fill", "");
        i.prep = call.getString("prep", "");
        i.checkoutScript = call.getString("checkoutScript", "");
        i.resume = call.getString("resume", "");
        i.izle = call.getString("izle", "");
        i.yerinde = call.getInt("yerinde", 0) == 1;
        i.adim = Math.min(Math.max(call.getInt("adim", 4), 1), 4);
        // cover: hazırlık ekranının en uzun kalacağı süre (saniye)
        i.cover = Math.min(Math.max(call.getInt("cover", 45), 20), 180);
        // entry: mağazaya ortaklık bağlantısıyla girilecekse ilk açılacak adres (başka alan adı olabilir, mağazaya yönlenir)
        String e = call.getString("entry", "").replace("{", "%7B").replace("}", "%7D");
        if (e.startsWith("https://")) i.entry = e;

        getActivity().runOnUiThread(() -> {
            if (getActivity().isFinishing() || getActivity().isDestroyed()) { call.reject("Ekran açılamadı"); return; }
            if (acik != null) { call.reject("Mağaza ekranı zaten açık"); return; }
            try {
                MagazaEkrani m = new MagazaEkrani(getActivity(), i, (ad, veri) -> {
                    if ("closed".equals(ad)) acik = null;
                    notifyListeners(ad, veri == null ? new JSObject() : veri);
                });
                m.show();
                acik = m;
                call.resolve();
            } catch (Exception x) {      // telefonda WebView güncellenirken ya da devre dışıyken
                acik = null;
                call.reject("Ekran açılamadı");
            }
        });
    }

    // Uygulama açıkken gösterilen bildirimin fotoğrafı: bildirimGorsel({ id, url }) → { oldu }
    @PluginMethod
    public void bildirimGorsel(PluginCall call) {
        int id = call.getInt("id", 0);
        String url = call.getString("url", "");
        new Thread(() -> {
            JSObject r = new JSObject();
            r.put("oldu", BildirimFoto.ekle(getContext(), id, url));
            call.resolve(r);
        }).start();
    }

    @PluginMethod
    public void close(PluginCall call) {
        getActivity().runOnUiThread(() -> { if (acik != null) acik.kapat(); call.resolve(); });
    }

    // Çıkış yapılınca mağaza penceresinde kalan mağaza girişleri, sepetleri ve çerezleri silinir. Dipbu'nun kendi kaydına (https://localhost)
    // dokunulmaz: orada cihaz kimliği durur. siteler: mağazaların alan adları (alt alan adları da silinir)
    @PluginMethod
    public void temizle(PluginCall call) {
        JSArray l = call.getArray("siteler", new JSArray());
        getActivity().runOnUiThread(() -> {
            try {
                CookieManager.getInstance().removeAllCookies(null);
                CookieManager.getInstance().flush();
                boolean tek = WebViewFeature.isFeatureSupported(WebViewFeature.DELETE_BROWSING_DATA);
                for (int n = 0; tek && n < l.length(); n++) {
                    String s = l.optString(n, "");
                    if (s.contains(".")) WebStorageCompat.deleteBrowsingDataForSite(WebStorage.getInstance(), s, () -> { });
                }
                if (!tek) eskiTemizle(l);
                call.resolve(new JSObject().put("depo", tek));
            } catch (Exception x) {
                call.reject("Silinemedi");
            }
        });
    }

    // Güncellenmemiş WebView mağaza başına silmeyi bilmiyor (WebStorage.deleteOrigin de localStorage'a dokunmuyor): görünmeyen, ağı kapalı bir sayfa
    // sırayla her mağazanın adresinde açılır ve deposunu boşaltır. Mağazaya istek gitmez
    private void eskiTemizle(JSArray l) {
        ArrayDeque<String> sira = new ArrayDeque<>();
        for (int n = 0; n < l.length(); n++) {
            String s = l.optString(n, "");
            if (s.contains(".")) for (String on : new String[] { "", "www.", "m." }) sira.add("https://" + on + s + "/");
        }
        WebView w = new WebView(getContext());
        w.getSettings().setJavaScriptEnabled(true);
        w.getSettings().setDomStorageEnabled(true);
        w.getSettings().setBlockNetworkLoads(true);
        w.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView v, String u) {
                v.evaluateJavascript("try{localStorage.clear();indexedDB.databases&&indexedDB.databases().then(function(d){d.forEach(function(x){indexedDB.deleteDatabase(x.name)})})}catch(e){}", r -> sonraki(v, sira));
            }
        });
        sonraki(w, sira);
    }

    private void sonraki(WebView w, ArrayDeque<String> sira) {
        String u = sira.poll();
        if (u == null) w.destroy(); else w.loadDataWithBaseURL(u, "<!doctype html><title></title>", "text/html", "utf-8", null);
    }

    @Override
    protected void handleOnDestroy() {
        if (acik != null) { acik.kapat(); acik = null; }
        super.handleOnDestroy();
    }
}
