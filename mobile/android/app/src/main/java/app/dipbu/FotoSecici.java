package app.dipbu;

import android.content.Context;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.webkit.ValueCallback;
import android.webkit.WebView;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.PickVisualMediaRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AlertDialog;
import androidx.core.content.FileProvider;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebChromeClient;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Arrays;

/* Sayfadaki fotoğraf seçici (assets/app.js FOTO_GIRIS). iPhone aynı kutuda "Fotoğraf Çek" ve "Fotoğraf Arşivi"ni sorar;
   Android'in kendi davranışı yalnızca dosya listesidir. Çekilen fotoğraf telefonda saklanmaz: sayfa okuduktan sonra silinir. */
class FotoSecici extends BridgeWebChromeClient {
    private static final long SILME_MS = 120000;
    private final Bridge kopru;
    private final ActivityResultLauncher<PickVisualMediaRequest> galeri;
    private ValueCallback<Uri[]> bekleyen;

    FotoSecici(Bridge bridge) {
        super(bridge);
        kopru = bridge;
        galeri = bridge.registerForActivityResult(new ActivityResultContracts.PickVisualMedia(), this::secildi);
    }

    // Seçilen fotoğraf önce uygulamanın geçici klasörüne alınır, sayfaya o verilir. Android galerisi bir fotoğrafı ilk kez
    // verirken değişiklik saatini "şimdi" yazıyor; saat okuma sırasında oynarsa sayfa "dosya değişti" deyip okumuyordu (NotReadableError).
    // Kamerayla çekilen gibi saklanmaz, sayfa okuduktan sonra silinir. Alınamazsa eskisi gibi seçicinin adresi verilir.
    private void secildi(Uri uri) {
        if (uri == null) { bildir(null); return; }
        ValueCallback<Uri[]> istek = bekleyen;
        Handler ana = new Handler(Looper.getMainLooper());
        new Thread(() -> {
            Uri sonuc = uri; Context c = kopru.getContext();
            File klasor = secilenler(c), f = new File(klasor, "JPEG_secilen_" + System.currentTimeMillis() + ".jpg");
            try {
                klasor.mkdirs();
                try (InputStream g = c.getContentResolver().openInputStream(uri); OutputStream k = new FileOutputStream(f)) {
                    byte[] b = new byte[65536]; for (int n; (n = g.read(b)) > 0; ) k.write(b, 0, n);
                }
                if (f.length() > 0) sonuc = FileProvider.getUriForFile(c, c.getPackageName() + ".fileprovider", f);
            } catch (Exception e) { f.delete(); }
            Uri[] s = { sonuc };
            ana.post(() -> { if (bekleyen == istek) bildir(s); });
            ana.postDelayed(f::delete, SILME_MS);
        }).start();
    }

    static File secilenler(Context c) { return new File(c.getCacheDir(), "secilen"); }

    private void bildir(Uri[] sonuc) {
        ValueCallback<Uri[]> b = bekleyen; bekleyen = null;
        if (b != null) b.onReceiveValue(sonuc);
    }

    @Override
    public boolean onShowFileChooser(WebView webView, ValueCallback<Uri[]> geri, FileChooserParams p) {
        boolean foto = Arrays.asList(p.getAcceptTypes()).contains("image/*");
        boolean kamera = kopru.getContext().getPackageManager().hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY);
        if (!foto || p.isCaptureEnabled() || p.getMode() != FileChooserParams.MODE_OPEN) return super.onShowFileChooser(webView, geri, p);
        bildir(null);
        bekleyen = geri;
        if (!kamera) { galeriAc(); return true; }
        boolean[] secildi = { false };
        new AlertDialog.Builder(kopru.getActivity(), R.style.FotoPenceresi)
            .setItems(new CharSequence[] { "Fotoğraf çek", "Fotoğraflardan seç" }, (d, i) -> {
                secildi[0] = true;
                if (i == 1) { galeriAc(); return; }
                super.onShowFileChooser(webView, sonuc -> { bildir(sonuc); new Handler(Looper.getMainLooper()).postDelayed(() -> cekilenleriSil(kopru.getContext().getExternalFilesDir(Environment.DIRECTORY_PICTURES)), SILME_MS); }, new Kamerali(p));
            })
            .setNegativeButton("Vazgeç", null)
            .setOnDismissListener(d -> { if (!secildi[0]) bildir(null); })
            .show();
        return true;
    }

    private void galeriAc() {
        try { galeri.launch(new PickVisualMediaRequest.Builder().setMediaType(ActivityResultContracts.PickVisualMedia.ImageOnly.INSTANCE).build()); }
        catch (Exception e) { bildir(null); }
    }

    // Kameranın yazdığı dosyalar (BridgeWebChromeClient: JPEG_….jpg)
    static void cekilenleriSil(File klasor) {
        File[] l = klasor == null ? null : klasor.listFiles((k, ad) -> ad.startsWith("JPEG_"));
        if (l != null) for (File f : l) f.delete();
    }

    // Aynı istek, "kamerayla çek" işaretli
    private static class Kamerali extends FileChooserParams {
        private final FileChooserParams asil;
        Kamerali(FileChooserParams p) { asil = p; }
        @Override public int getMode() { return asil.getMode(); }
        @Override public String[] getAcceptTypes() { return asil.getAcceptTypes(); }
        @Override public boolean isCaptureEnabled() { return true; }
        @Override public CharSequence getTitle() { return asil.getTitle(); }
        @Override public String getFilenameHint() { return asil.getFilenameHint(); }
        @Override public android.content.Intent createIntent() { return asil.createIntent(); }
    }
}
