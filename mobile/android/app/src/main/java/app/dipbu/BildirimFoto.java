package app.dipbu;

/* Uygulama açıkken gelen bildirime fotoğraf ekler. Arkada ve kapalıyken fotoğrafı Firebase'in kendi kodu koyar; açıkken bildirimi
   sayfa kurar (assets/app.js bilSerit) ve kullandığı eklenti internetten fotoğraf alamaz. Bildirim önce yazıyla görünür, fotoğraf
   inince aynı bildirim sessizce yenilenir. Fotoğraf inmezse ya da bildirim bu arada kapatıldıysa hiçbir şey değişmez. */

import android.app.Notification;
import android.app.NotificationManager;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.service.notification.StatusBarNotification;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

final class BildirimFoto {
    private static final int EN_COK = 1024 * 1024;   // Firebase'in sınırıyla aynı

    private BildirimFoto() {}

    static boolean ekle(Context c, int id, String adres) {
        try {
            Bitmap foto = indir(adres);
            NotificationManager m = c.getSystemService(NotificationManager.class);
            if (foto == null || m == null) return false;
            for (StatusBarNotification s : m.getActiveNotifications()) {
                if (s.getId() != id) continue;
                Notification n = Notification.Builder.recoverBuilder(c, s.getNotification())
                    .setLargeIcon(foto)
                    .setStyle(new Notification.BigPictureStyle().bigPicture(foto).bigLargeIcon((Bitmap) null))
                    .setOnlyAlertOnce(true)
                    .build();
                m.notify(s.getTag(), id, n);
                return true;
            }
        } catch (Exception | OutOfMemoryError e) { /* bildirim yazıyla kalır */ }
        return false;
    }

    private static Bitmap indir(String adres) throws Exception {
        if (!adres.startsWith("https://")) return null;
        HttpURLConnection b = (HttpURLConnection) new URL(adres).openConnection();
        b.setConnectTimeout(8000);
        b.setReadTimeout(8000);
        try {
            if (b.getResponseCode() != 200) return null;
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            try (InputStream i = b.getInputStream()) {
                byte[] t = new byte[16384];
                for (int k; (k = i.read(t)) > 0; ) { o.write(t, 0, k); if (o.size() > EN_COK) return null; }
            }
            byte[] v = o.toByteArray();
            BitmapFactory.Options a = new BitmapFactory.Options();
            a.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(v, 0, v.length, a);
            a.inSampleSize = 1;
            while (Math.max(a.outWidth, a.outHeight) / a.inSampleSize > 1600) a.inSampleSize *= 2;
            a.inJustDecodeBounds = false;
            return BitmapFactory.decodeByteArray(v, 0, v.length, a);
        } finally { b.disconnect(); }
    }
}
