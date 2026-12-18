package app.dipbu;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Dipbu'nun kendi eklentileri (iOS'takilerle aynı adlar): satın alma ve Google ile giriş
        registerPlugin(DipbuSatinPlugin.class);
        registerPlugin(DipbuGirisPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
