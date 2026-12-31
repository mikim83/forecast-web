package com.dobworld.calima;

import android.content.Context;
import android.content.SharedPreferences;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

/** Lo que comparten la app y el widget: idioma, red y ciudad de cada widget. */
final class Calima {
    static final String WEB = "https://calima.dob-world.com";

    static String lang() {
        String l = Locale.getDefault().getLanguage();
        return l.equals("es") || l.equals("ca") ? l : "en";
    }

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("calima", Context.MODE_PRIVATE);
    }

    /** Ciudad del widget; si no tiene (añadido desde la app), la última elegida. 0 = ninguna. */
    static long cityOf(Context c, int widget) {
        SharedPreferences p = prefs(c);
        long id = p.getLong("city." + widget, 0);
        if (id == 0) {
            id = p.getLong("city.last", 0);
            if (id != 0) p.edit().putLong("city." + widget, id).apply();
        }
        return id;
    }

    static String get(String url) throws IOException {
        HttpURLConnection con = (HttpURLConnection) new URL(url).openConnection();
        con.setConnectTimeout(6000);
        con.setReadTimeout(6000);
        con.setRequestProperty("User-Agent", "calima-widget/0.1 (Android)");
        try (InputStream in = con.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192];
            for (int n; (n = in.read(buf)) > 0; ) {
                out.write(buf, 0, n);
                if (out.size() > 1_000_000) throw new IOException("respuesta demasiado grande");
            }
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        } finally {
            con.disconnect();
        }
    }
}
