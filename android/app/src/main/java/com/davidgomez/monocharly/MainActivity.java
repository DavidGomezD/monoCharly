package com.davidgomez.monocharly;

import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import androidx.activity.EdgeToEdge;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

// La app es una "ventana" que muestra el juego web (Capacitor).
// Aquí solo ajustamos cosas de Android:
//   - pantalla completa: se ocultan la barra de notificaciones y la de navegación
//     (aparecen un momento si deslizas desde el borde)
//   - la pantalla no se apaga mientras juegas
//   - el juego se dibuja también en la zona de la cámara (punto u óvalo); el CSS
//     de la consola aleja los botones de ahí con --safe-area-inset-*
// La orientación horizontal está en AndroidManifest.xml (sensorLandscape).
public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Acostado, la cámara queda en un lado "corto" de la pantalla: dibujar ahí también
        // (si no, Android deja una franja negra de ese lado)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams params = getWindow().getAttributes();
            params.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(params);
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        hideSystemBars();
    }

    // Al volver a la app (por ejemplo, tras ver una notificación) se vuelven a ocultar
    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    private void hideSystemBars() {
        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        controller.hide(WindowInsetsCompat.Type.systemBars());
        controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    }
}
