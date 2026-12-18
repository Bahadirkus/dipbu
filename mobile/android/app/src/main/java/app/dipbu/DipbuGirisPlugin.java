package app.dipbu;

/* Dipbu girişi (Android): Google ile giriş, Android Kimlik Bilgisi Yöneticisi (Credential Manager) üzerinden.
   iOS'taki DipbuGiris eklentisinin google() yöntemiyle aynı: google({ clientId }) → { idToken, ad }
   clientId: Google'ın WEB istemci kimliği (sunucu GOOGLE_AUD'da kabul eder; kimlik belgesinin alıcısı budur).
   Çalışması için aynı Google Cloud projesinde "Android" türünde bir OAuth istemcisi olmalı: paket app.dipbu,
   SHA-1: yükleme anahtarı ve Play Uygulama İmzalama anahtarı. */

import androidx.core.content.ContextCompat;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

@CapacitorPlugin(name = "DipbuGiris")
public class DipbuGirisPlugin extends Plugin {

    @PluginMethod
    public void google(PluginCall call) {
        String istemci = call.getString("clientId", "");
        if (istemci == null || istemci.isEmpty()) { call.reject("Google ile giriş ayarlı değil"); return; }
        GetSignInWithGoogleOption secenek = new GetSignInWithGoogleOption.Builder(istemci).build();
        GetCredentialRequest istek = new GetCredentialRequest.Builder().addCredentialOption(secenek).build();
        CredentialManager yonetici = CredentialManager.create(getContext());
        yonetici.getCredentialAsync(getActivity(), istek, null, ContextCompat.getMainExecutor(getContext()),
            new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override
                public void onResult(GetCredentialResponse sonuc) {
                    Credential k = sonuc.getCredential();
                    if (k instanceof CustomCredential && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(k.getType())) {
                        try {
                            GoogleIdTokenCredential g = GoogleIdTokenCredential.createFrom(((CustomCredential) k).getData());
                            JSObject o = new JSObject();
                            o.put("idToken", g.getIdToken());
                            o.put("ad", g.getDisplayName() != null ? g.getDisplayName() : "");
                            call.resolve(o);
                        } catch (Exception e) { call.reject("Google kimliği okunamadı"); }
                    } else call.reject("Beklenmeyen giriş türü");
                }
                @Override
                public void onError(GetCredentialException e) {
                    if (e instanceof GetCredentialCancellationException) call.reject("iptal");
                    else call.reject(e.getMessage() != null ? e.getMessage() : "Google ile giriş yapılamadı");
                }
            });
    }
}
