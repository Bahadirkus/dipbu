package app.dipbu;

/* Dipbu uygulama içi satın alma: Google Play Billing (Play Billing Library 8).
   iOS'taki DipbuSatin eklentisiyle (mobile/ios/App/App/CapacitorView.swift) aynı yöntemler:
     urunler({ urunler }) → { urunler: [{ urun, fiyat, ad }] }
     satinAl({ urun })    → { urun, islem: siparişNo, belirtec: purchaseToken } | { iptal } | { bekliyor }
     bitir({ urun, belirtec }) → paket (jeton_20, jeton_40, jeton_60) tüketilir; abonelik sunucuda onaylanır (/hak/satin)
     bekleyenler()        → ödemesi alınmış, henüz kapatılmamış satın almalar
     geriYukle()          → süren abonelikler
   Sunucu (api/hak.js) her satın almayı Google Play Developer API ile doğrular.

   Bağlantı: MainActivity'de registerPlugin, app/build.gradle'da com.android.billingclient:billing.
   Play Console'da ürünler: plus_aylik ve plus_yillik (abonelik, birer temel plan), jeton_20, jeton_40, jeton_60 (tek seferlik, tüketilebilir). */

import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.ConsumeParams;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

@CapacitorPlugin(name = "DipbuSatin")
public class DipbuSatinPlugin extends Plugin implements PurchasesUpdatedListener {
    private static final List<String> ABONELIK = Arrays.asList("plus_aylik", "plus_yillik");
    private static final List<String> PAKET = Arrays.asList("jeton_20", "jeton_40", "jeton_60");
    private BillingClient istemci;
    private PluginCall bekleyenCagri;   // satın alma ekranı açıkken

    @Override
    public void load() {
        istemci = BillingClient.newBuilder(getContext())
            .setListener(this)
            .enableAutoServiceReconnection()
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .build();
    }

    private interface Hazir { void calis(); }
    // Açılışta "fiyatlar" ve "bekleyenler" aynı anda sorulur. Bağlantı kurulurken ikinci kez bağlanılmaz (Play bunu hata sayar): istekler sıraya girer
    private final List<Runnable> hazirSira = new ArrayList<>(), hataSira = new ArrayList<>();
    private void bagla(PluginCall call, Hazir sonra) {
        getBridge().executeOnMainThread(() -> {
            if (istemci.isReady()) { sonra.calis(); return; }
            hazirSira.add(sonra::calis);
            hataSira.add(() -> call.reject("Google Play'e bağlanılamadı"));
            if (hazirSira.size() > 1) return;
            istemci.startConnection(new BillingClientStateListener() {
                @Override public void onBillingSetupFinished(BillingResult r) { getBridge().executeOnMainThread(() -> bosalt(r.getResponseCode() == BillingClient.BillingResponseCode.OK)); }
                @Override public void onBillingServiceDisconnected() { getBridge().executeOnMainThread(() -> bosalt(false)); }
            });
        });
    }
    private void bosalt(boolean hazir) {
        List<Runnable> l = new ArrayList<>(hazir ? hazirSira : hataSira);
        hazirSira.clear(); hataSira.clear();
        for (Runnable is : l) is.run();
    }

    private static String tur(String urun) { return ABONELIK.contains(urun) ? BillingClient.ProductType.SUBS : BillingClient.ProductType.INAPP; }

    private QueryProductDetailsParams sorgu(List<String> urunler) {
        List<QueryProductDetailsParams.Product> l = new ArrayList<>();
        for (String u : urunler) l.add(QueryProductDetailsParams.Product.newBuilder().setProductId(u).setProductType(tur(u)).build());
        return QueryProductDetailsParams.newBuilder().setProductList(l).build();
    }

    private static String fiyat(ProductDetails d) {
        if (d.getOneTimePurchaseOfferDetails() != null) return d.getOneTimePurchaseOfferDetails().getFormattedPrice();
        List<ProductDetails.SubscriptionOfferDetails> o = d.getSubscriptionOfferDetails();
        if (o == null || o.isEmpty()) return "";
        List<ProductDetails.PricingPhase> f = o.get(0).getPricingPhases().getPricingPhaseList();
        return f.isEmpty() ? "" : f.get(f.size() - 1).getFormattedPrice();
    }

    private JSObject ozet(Purchase p) {
        JSObject o = new JSObject();
        o.put("urun", p.getProducts().isEmpty() ? "" : p.getProducts().get(0));
        o.put("islem", p.getOrderId() != null ? p.getOrderId() : p.getPurchaseToken());
        o.put("belirtec", p.getPurchaseToken());
        return o;
    }

    @PluginMethod
    public void urunler(PluginCall call) {
        bagla(call, () -> {
            List<String> hepsi = new ArrayList<>(ABONELIK); hepsi.addAll(PAKET);
            JSArray sonuc = new JSArray();
            // Abonelik ve tek seferlik ürün ayrı sorulur (aynı sorguda iki tür olmaz)
            istemci.queryProductDetailsAsync(sorgu(ABONELIK), (r1, s1) -> {
                for (ProductDetails d : s1.getProductDetailsList()) { JSObject o = new JSObject(); o.put("urun", d.getProductId()); o.put("fiyat", fiyat(d)); o.put("ad", d.getName()); sonuc.put(o); }
                istemci.queryProductDetailsAsync(sorgu(PAKET), (r2, s2) -> {
                    for (ProductDetails d : s2.getProductDetailsList()) { JSObject o = new JSObject(); o.put("urun", d.getProductId()); o.put("fiyat", fiyat(d)); o.put("ad", d.getName()); sonuc.put(o); }
                    JSObject c = new JSObject(); c.put("urunler", sonuc); call.resolve(c);
                });
            });
        });
    }

    @PluginMethod
    public void satinAl(PluginCall call) {
        String urun = call.getString("urun", "");
        if (!ABONELIK.contains(urun) && !PAKET.contains(urun)) { call.reject("Bilinmeyen ürün"); return; }
        if (bekleyenCagri != null) { call.reject("Satın alma ekranı zaten açık"); return; }
        if (!ABONELIK.contains(urun)) { akisAc(call, urun, null); return; }
        // Aylıktan yıllığa (ya da tersi) geçişte eski abonelik yenisiyle değiştirilir. Belirtilmezse Google ikisini birden sürdürür, iki ücret alır
        bagla(call, () -> istemci.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.SUBS).build(), (r, l) -> {
            if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) { call.reject("Abonelik durumu okunamadı"); return; }
            String eski = null;
            for (Purchase p : l) if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED && !p.getProducts().contains(urun)) for (String u : p.getProducts()) if (ABONELIK.contains(u)) eski = p.getPurchaseToken();
            akisAc(call, urun, eski);
        }));
    }

    private void akisAc(PluginCall call, String urun, String eskiBelirtec) {
        bagla(call, () -> istemci.queryProductDetailsAsync(sorgu(Arrays.asList(urun)), (r, s) -> {
            List<ProductDetails> l = s.getProductDetailsList();
            if (l.isEmpty()) { call.reject("Ürün Google Play'de bulunamadı"); return; }
            ProductDetails d = l.get(0);
            BillingFlowParams.ProductDetailsParams.Builder pb = BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(d);
            if (ABONELIK.contains(urun)) {
                List<ProductDetails.SubscriptionOfferDetails> o = d.getSubscriptionOfferDetails();
                if (o == null || o.isEmpty()) { call.reject("Abonelik planı bulunamadı"); return; }
                pb.setOfferToken(o.get(0).getOfferToken());
            }
            BillingFlowParams.Builder ab = BillingFlowParams.newBuilder().setProductDetailsParamsList(Arrays.asList(pb.build()));
            if (eskiBelirtec != null) ab.setSubscriptionUpdateParams(BillingFlowParams.SubscriptionUpdateParams.newBuilder().setOldPurchaseToken(eskiBelirtec)
                .setSubscriptionReplacementMode(BillingFlowParams.SubscriptionUpdateParams.ReplacementMode.WITH_TIME_PRORATION).build());      // kalan süre yeni plana eklenir
            BillingFlowParams akis = ab.build();
            bekleyenCagri = call;
            getActivity().runOnUiThread(() -> {
                BillingResult b = istemci.launchBillingFlow(getActivity(), akis);
                PluginCall c = bekleyenCagri;
                if (b.getResponseCode() == BillingClient.BillingResponseCode.OK || c == null) return;
                bekleyenCagri = null;
                if (b.getResponseCode() == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) zatenAlinmis(c); else c.reject("Satın alma açılamadı");
            });
        }));
    }

    @Override
    public void onPurchasesUpdated(BillingResult r, List<Purchase> satinlar) {
        PluginCall call = bekleyenCagri; bekleyenCagri = null;
        if (r.getResponseCode() == BillingClient.BillingResponseCode.USER_CANCELED) { if (call != null) { JSObject o = new JSObject(); o.put("iptal", true); call.resolve(o); } return; }
        if (r.getResponseCode() == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED && call != null) { zatenAlinmis(call); return; }
        if (r.getResponseCode() != BillingClient.BillingResponseCode.OK || satinlar == null || satinlar.isEmpty()) { if (call != null) call.reject("Satın alma tamamlanamadı"); return; }
        Purchase p = satinlar.get(0);
        // Onayı sonradan gelen ödeme: yalnız ödeme alındıysa bildirilir
        if (call == null) { if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) notifyListeners("islem", ozet(p)); return; }
        sonuclandir(call, p);
    }

    private void sonuclandir(PluginCall call, Purchase p) {
        if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) { call.resolve(ozet(p)); return; }
        JSObject o = new JSObject(); o.put("bekliyor", true); call.resolve(o);
    }

    // Ödemesi alınmış ama Dipbu'ya yazılamamış ürün yeniden istenirse Google yeni ücret almaz, "zaten alınmış" der: o satın alma işlenir
    private void zatenAlinmis(PluginCall call) {
        String urun = call.getString("urun", "");
        bagla(call, () -> istemci.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(tur(urun)).build(), (r, l) -> {
            for (Purchase p : l) if (p.getProducts().contains(urun)) { sonuclandir(call, p); return; }
            call.reject("Satın alma tamamlanamadı");
        }));
    }

    // Sunucu hakkı yazdıktan sonra: paket tüketilir (yeniden alınabilsin), abonelik onaylanmadıysa onaylanır
    @PluginMethod
    public void bitir(PluginCall call) {
        String urun = call.getString("urun", ""), belirtec = call.getString("belirtec", "");
        if (belirtec.isEmpty()) { call.resolve(); return; }
        bagla(call, () -> {
            if (PAKET.contains(urun)) istemci.consumeAsync(ConsumeParams.newBuilder().setPurchaseToken(belirtec).build(), (r, t) -> call.resolve());
            else istemci.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(belirtec).build(), r -> call.resolve());
        });
    }

    private void satinlar(String tur, List<JSObject> liste, boolean yalnizKapanmamis, Runnable sonra) {
        istemci.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(tur).build(), (r, l) -> {
            for (Purchase p : l) {
                if (p.getPurchaseState() != Purchase.PurchaseState.PURCHASED) continue;
                if (yalnizKapanmamis && BillingClient.ProductType.SUBS.equals(tur) && p.isAcknowledged()) continue;
                liste.add(ozet(p));
            }
            sonra.run();
        });
    }

    @PluginMethod
    public void bekleyenler(PluginCall call) {
        bagla(call, () -> {
            List<JSObject> l = new ArrayList<>();
            // Tüketilmemiş paketler ve onaylanmamış abonelikler
            satinlar(BillingClient.ProductType.INAPP, l, true, () -> satinlar(BillingClient.ProductType.SUBS, l, true, () -> {
                JSObject c = new JSObject(); c.put("islemler", new JSArray(l)); call.resolve(c);
            }));
        });
    }

    @PluginMethod
    public void geriYukle(PluginCall call) {
        bagla(call, () -> {
            List<JSObject> l = new ArrayList<>();
            // Google okunamadıysa boş liste "satın alma yok" sayılmaz
            istemci.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.SUBS).build(), (r, alinan) -> {
                if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) { call.reject("Geri yükleme yapılamadı"); return; }
                for (Purchase p : alinan) if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) l.add(ozet(p));
                JSObject c = new JSObject(); c.put("islemler", new JSArray(l)); call.resolve(c);
            });
        });
    }
}
