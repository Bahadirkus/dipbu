package app.dipbu;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Dipbu'nun kendi eklentisi (iOS'takiyle aynı ad): uygulama içi satın alma.
        // Google ve Apple girişi tarayıcı penceresinde (Custom Tab) yapılır, eklenti gerekmez.
        registerPlugin(DipbuSatinPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
