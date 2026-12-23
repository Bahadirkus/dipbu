package app.dipbu;

import android.animation.AnimatorSet;
import android.animation.ObjectAnimator;
import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.os.SystemClock;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.animation.AccelerateDecelerateInterpolator;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.List;

/** Mağaza sepeti hazırlanırken görünen yükleme ekranı (iOS'taki SepetYukleme ile aynı): ortada logo, çevresinde dolan halka,
    altında yalnızca adım başlıkları. Halka hiç durmaz: yavaşlayarak ilerler, adım bitince yetişir, geri gitmez; sonuna yalnızca iş
    bitince gelir. Uzun süren adımda da hareket görünsün diye dolu kısmın üstünden sürekli bir ışık geçer. */
final class SepetYukleme extends LinearLayout {
    static final int VURGU = 0xFFD6143F, YAZI = 0xFF000000, IKINCIL = 0xFF6C6C70, UCUNCUL = 0xFFB4B4B9;
    private static final String[] BASLIK = { "Ürünler ekleniyor", "Sepet kontrol ediliyor", "Adres giriliyor", "Ödeme açılıyor" };
    private final Halka halka;
    private final LinearLayout liste;
    private final List<Isaret> isaretler = new ArrayList<>();
    private final List<TextView> yazilar = new ArrayList<>();
    private int adim = -1;

    SepetYukleme(Context c, int sayi) {
        super(c);
        setOrientation(VERTICAL);
        setGravity(Gravity.CENTER_HORIZONTAL);
        FrameLayout kutu = new FrameLayout(c);
        halka = new Halka(c);
        kutu.addView(halka, new FrameLayout.LayoutParams(dp(112), dp(112)));
        ImageView logo = new ImageView(c);
        logo.setImageResource(R.drawable.sepet_logo);
        logo.setScaleType(ImageView.ScaleType.FIT_CENTER);
        kutu.addView(logo, new FrameLayout.LayoutParams(dp(48), dp(48), Gravity.CENTER));
        addView(kutu, new LayoutParams(dp(112), dp(112)));

        liste = new LinearLayout(c);
        liste.setOrientation(VERTICAL);
        LayoutParams lp = new LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(40);
        addView(liste, lp);
        for (int i = 0; i < Math.min(sayi, BASLIK.length); i++) {
            LinearLayout satir = new LinearLayout(c);
            satir.setGravity(Gravity.CENTER_VERTICAL);
            Isaret k = new Isaret(c);
            satir.addView(k, new LayoutParams(dp(24), dp(24)));
            TextView y = new TextView(c);
            y.setText(BASLIK[i]);
            y.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
            LayoutParams yp = new LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT);
            yp.setMarginStart(dp(12));
            satir.addView(y, yp);
            LayoutParams sp = new LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT);
            if (i > 0) sp.topMargin = dp(14);
            liste.addView(satir, sp);
            isaretler.add(k);
            yazilar.add(y);
        }
        yaz();
    }

    private int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }
    static boolean hareketVar() { return ValueAnimator.areAnimatorsEnabled(); }

    /** Adım yalnızca ileri gider; mağaza sepet sayfasına geri dönse de başlık geri sarmaz */
    @SuppressWarnings("deprecation")
    void adimaGec(int yeni) {
        int n = Math.min(yeni, isaretler.size() - 1);
        if (n <= adim) return;
        adim = n;
        halka.adim(n, isaretler.size());
        yaz();
        announceForAccessibility(BASLIK[n]);
    }

    void sifirla() { adim = -1; halka.sifirla(); yaz(); }

    /** Halka tamamlanır, bütün başlıklar işaretlenir, sonra ekran açılır */
    void bitir(Runnable sonra) {
        adim = isaretler.size();
        halka.bitir();
        yaz();
        postDelayed(sonra, 650);
    }

    private void yaz() {
        for (int i = 0; i < isaretler.size(); i++) {
            boolean bitti = i < adim, simdi = i == adim;
            isaretler.get(i).yaz(bitti ? 2 : simdi ? 1 : 0);
            yazilar.get(i).setTextColor(simdi ? YAZI : bitti ? IKINCIL : UCUNCUL);
        }
    }

    /** Dolan halka */
    private static final class Halka extends View {
        private final Paint iz = new Paint(Paint.ANTI_ALIAS_FLAG), dolu = new Paint(Paint.ANTI_ALIAS_FLAG), isik = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final RectF kutu = new RectF();
        private double oran = 0, gecen = 0;
        private long son = 0;
        private int adim = -1, sayi = 1;
        private boolean bitiyor = false;

        Halka(Context c) {
            super(c);
            float k = 4 * getResources().getDisplayMetrics().density;
            for (Paint p : new Paint[] { iz, dolu, isik }) { p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(k); p.setStrokeCap(Paint.Cap.ROUND); }
            iz.setColor(0xFFE5E5EA);
            dolu.setColor(VURGU);
            isik.setColor(Color.WHITE);
        }

        void adim(int n, int s) { adim = n; sayi = Math.max(1, s); postInvalidateOnAnimation(); }
        void sifirla() { adim = -1; oran = 0; gecen = 0; son = 0; bitiyor = false; invalidate(); }
        void bitir() { bitiyor = true; postInvalidateOnAnimation(); }

        @Override
        protected void onDraw(Canvas c) {
            long t = SystemClock.uptimeMillis();
            double dt = son > 0 ? Math.min((t - son) / 1000.0, 0.1) : 0;      // arka plandan dönünce sıçramasın
            son = t;
            gecen += dt;
            boolean suruyor = adim >= 0;
            if (bitiyor) {
                oran += (1 - oran) * (1 - Math.exp(-9 * dt));
                if (oran > 0.997) { oran = 1; suruyor = false; }
            } else if (adim >= 0) {
                double pay = 1.0 / sayi, taban = adim * pay;
                if (oran < taban) oran += (taban - oran) * (1 - Math.exp(-3 * dt));      // adım bitti: yetiş
                // Adımın payı dolduysa daha yavaş sürer; 0,97'yi geçmez (iş bitmeden halka kapanmaz)
                double hiz = Math.max((0.97 - oran) * (oran < taban + pay * 0.9 ? 0.05 : 0.02), 0.002);
                oran = Math.max(oran, Math.min(0.97, oran + hiz * dt));
            }
            float p = 3 * getResources().getDisplayMetrics().density;
            kutu.set(p, p, getWidth() - p, getHeight() - p);
            c.drawOval(kutu, iz);
            if (oran > 0) c.drawArc(kutu, -90, (float) (360 * oran), false, dolu);
            if (!bitiyor && oran >= 0.04 && hareketVar()) {
                double tur = (gecen / 1.8) % 1, bas = tur * (oran + 0.12), ilk = Math.min(oran, Math.max(0, bas - 0.12)), sonu = Math.min(oran, bas);
                if (sonu - ilk > 0.002) {
                    isik.setAlpha((int) (115 * Math.sin(tur * Math.PI)));
                    c.drawArc(kutu, (float) (-90 + 360 * ilk), (float) (360 * (sonu - ilk)), false, isik);
                }
            }
            if (suruyor && isShown()) postInvalidateOnAnimation();
        }

        @Override
        protected void onVisibilityChanged(View v, int g) {
            super.onVisibilityChanged(v, g);
            if (g == VISIBLE) { son = 0; postInvalidateOnAnimation(); }
        }
    }

    /** Adımın işareti: 0 boş daire, 1 süren (nabız gibi atar), 2 tamam */
    private static final class Isaret extends View {
        private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        private final Path tik = new Path();
        private int hal = -1;
        private AnimatorSet nabiz;

        Isaret(Context c) { super(c); setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO); }

        void yaz(int h) {
            if (h == hal) return;
            hal = h;
            if (nabiz != null) { nabiz.cancel(); nabiz = null; }
            setAlpha(1); setScaleX(1); setScaleY(1);
            // Uzun süren adımda ekran donmuş sanılmasın; animasyonlar kapalıysa atmaz
            if (h == 1 && hareketVar()) {
                nabiz = new AnimatorSet();
                nabiz.playTogether(tekrar("alpha", 0.35f), tekrar("scaleX", 0.84f), tekrar("scaleY", 0.84f));
                nabiz.setInterpolator(new AccelerateDecelerateInterpolator());
                nabiz.start();
            }
            invalidate();
        }

        private ObjectAnimator tekrar(String ozellik, float hedef) {
            ObjectAnimator a = ObjectAnimator.ofFloat(this, ozellik, 1f, hedef);
            a.setDuration(750);
            a.setRepeatMode(ValueAnimator.REVERSE);
            a.setRepeatCount(ValueAnimator.INFINITE);
            return a;
        }

        @Override
        protected void onDetachedFromWindow() { if (nabiz != null) nabiz.cancel(); super.onDetachedFromWindow(); }

        @Override
        protected void onDraw(Canvas c) {
            float d = getResources().getDisplayMetrics().density, x = getWidth() / 2f, y = getHeight() / 2f, r = 9 * d;
            p.setColor(hal == 0 ? UCUNCUL : VURGU);
            if (hal == 2) {
                p.setStyle(Paint.Style.FILL);
                c.drawCircle(x, y, r + 0.7f * d, p);
                p.setColor(Color.WHITE); p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(1.8f * d); p.setStrokeCap(Paint.Cap.ROUND); p.setStrokeJoin(Paint.Join.ROUND);
                tik.reset(); tik.moveTo(x - 4 * d, y + 0.3f * d); tik.lineTo(x - 1.2f * d, y + 3.2f * d); tik.lineTo(x + 4.2f * d, y - 3.4f * d);
                c.drawPath(tik, p);
                return;
            }
            p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(1.5f * d);
            c.drawCircle(x, y, r, p);
            if (hal == 1) { p.setStyle(Paint.Style.FILL); c.drawCircle(x, y, 5.5f * d, p); }
        }
    }
}
