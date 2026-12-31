package com.dobworld.calima;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.DashPathEffect;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.util.Locale;
import java.util.TimeZone;

/**
 * Las próximas 24 horas como el perfil de la web: la temperatura es el relieve.
 * Se dibuja en cuatro capas sin color (solo opacidad) que el diseño tiñe, para que
 * el modo claro u oscuro lo decida el sistema sin tener que volver a dibujar.
 */
final class Chart {
    static final int HOURS = 24;

    /** Capas, de abajo arriba: relieve, curva, lluvia y tinta. */
    final Bitmap[] layers = new Bitmap[4];
    private final Canvas[] canvas = new Canvas[4];
    private final float dp;

    private Chart(Context context, float width, float height) {
        float density = context.getResources().getDisplayMetrics().density;
        // Con tope: el tamaño de lo que se puede enviar a un widget es limitado
        dp = Math.min(density, 900f / width);
        for (int i = 0; i < layers.length; i++) {
            layers[i] = Bitmap.createBitmap(Math.max(1, (int) (width * dp)), Math.max(1, (int) (height * dp)), Bitmap.Config.ALPHA_8);
            canvas[i] = new Canvas(layers[i]);
        }
    }

    private static Paint paint(int alpha) {
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setAlpha(alpha);
        return p;
    }

    private Paint stroke(int alpha, float width) {
        Paint p = paint(alpha);
        p.setStyle(Paint.Style.STROKE);
        p.setStrokeWidth(width * dp);
        p.setStrokeJoin(Paint.Join.ROUND);
        p.setStrokeCap(Paint.Cap.ROUND);
        return p;
    }

    private Paint text(float size, boolean bold, int alpha) {
        Paint p = paint(alpha);
        p.setTextSize(size * dp);
        p.setTextAlign(Paint.Align.CENTER);
        if (bold) p.setTypeface(Typeface.DEFAULT_BOLD);
        return p;
    }

    /** @param first primera hora posterior a la actual dentro de la serie */
    static Chart draw(Context context, JSONObject data, int first, float width, float height, float scale) throws JSONException {
        JSONObject hourly = data.getJSONObject("hourly"), now = data.getJSONObject("current");
        JSONArray time = hourly.getJSONArray("time"), temps = hourly.getJSONArray("temperature_2m"),
                codes = hourly.getJSONArray("weather_code"), days = hourly.getJSONArray("is_day"), rain = hourly.optJSONArray("precipitation");
        int n = Math.min(HOURS + 1, time.length() - first + 1); // "ahora" y las siguientes
        if (n < 2) return null;

        double[] t = new double[n], mm = new double[n];
        String[] at = new String[n];
        int[] code = new int[n];
        boolean[] day = new boolean[n];
        for (int k = 0; k < n; k++) {
            int i = Math.max(0, first - 1 + k);
            at[k] = time.getString(i);
            t[k] = k == 0 ? now.getDouble("temperature_2m") : temps.getDouble(i);
            code[k] = k == 0 ? now.getInt("weather_code") : codes.getInt(i);
            day[k] = k == 0 ? now.optInt("is_day", 1) == 1 : days.getInt(i) == 1;
            mm[k] = rain == null ? 0 : rain.optDouble(i, 0);
        }

        Chart c = new Chart(context, width, height);
        float dp = c.dp, w = width * dp, h = height * dp;
        float s = Math.max(0.8f, Math.min(1.35f, scale));
        float label = 10 * s, icon = 16 * s, value = 12 * s;
        // Columnas con texto: cada 3 horas, o más separadas si no caben
        int every = width / 8 >= 30 * s ? 3 : width / 6 >= 30 * s ? 4 : 6;
        float margin = 15 * s * dp;
        float headH = (label + icon + 5) * dp;
        float top = headH + (value + 5) * dp, bottom = h - 3 * dp;
        double lo = t[0], hi = t[0];
        for (double v : t) {
            lo = Math.min(lo, v);
            hi = Math.max(hi, v);
        }
        double span = Math.max(4, hi - lo);
        float[] x = new float[n], y = new float[n];
        for (int k = 0; k < n; k++) {
            x[k] = margin + (w - margin - 4 * dp) * k / (float) HOURS;
            // El relieve deja debajo un tercio de la altura, para la lluvia y el volumen
            y[k] = top + (float) ((hi - t[k]) / span) * (bottom - top) * 0.62f;
        }

        Path ridge = new Path();
        ridge.moveTo(0, y[0]);
        for (int k = 0; k < n; k++) ridge.lineTo(x[k], y[k]);
        ridge.lineTo(w, y[n - 1]);
        Path area = new Path(ridge);
        area.lineTo(w, h);
        area.lineTo(0, h);
        area.close();

        Canvas land = c.canvas[0];
        for (int k = 0; k < n - 1; k++) {
            if (!day[k]) land.drawRect(x[k], headH, x[k + 1], h, paint(22)); // noche
        }
        land.drawPath(area, paint(48));
        land.save();
        land.clipPath(area);
        for (int i = 1; i <= 8; i++) {
            land.save();
            land.translate(0, i * 9 * dp);
            land.drawPath(ridge, c.stroke(70, 0.8f));
            land.restore();
        }
        land.restore();

        c.canvas[1].drawPath(ridge, c.stroke(255, 2.2f));

        Canvas wet = c.canvas[2], ink = c.canvas[3];
        double most = 4;
        for (double v : mm) most = Math.max(most, v);
        for (int k = 1; k < n; k++) {
            if (mm[k] <= 0) continue;
            float bar = Math.max(2 * dp, (float) (mm[k] / most) * (bottom - top) * 0.45f);
            wet.drawRect(x[k] - 3 * dp, h - bar, x[k] + 3 * dp, h, paint(215));
        }

        Paint midnight = c.stroke(120, 1);
        midnight.setPathEffect(new DashPathEffect(new float[]{3 * dp, 4 * dp}, 0));
        SimpleDateFormat iso = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm", Locale.ROOT), weekday = new SimpleDateFormat("EEE", Locale.getDefault());
        iso.setTimeZone(TimeZone.getTimeZone("UTC"));
        weekday.setTimeZone(TimeZone.getTimeZone("UTC"));
        for (int k = 1; k < n; k++) {
            if (!at[k].endsWith("T00:00")) continue;
            Path line = new Path();
            line.moveTo(x[k], headH);
            line.lineTo(x[k], h);
            ink.drawPath(line, midnight);
            try {
                Paint p = c.text(label, true, 170);
                p.setTextAlign(Paint.Align.LEFT);
                ink.drawText(weekday.format(iso.parse(at[k])), x[k] + 3 * dp, h - 3 * dp, p);
            } catch (ParseException ignored) {
                // sin nombre de día
            }
        }

        for (int k = 0; k < n && k < HOURS; k += every) {
            ink.drawText(k == 0 ? context.getString(R.string.now) : at[k].substring(11, 13) + "h", Math.max(x[k], margin), label * dp, c.text(label, k == 0, 190));
            Drawable symbol = context.getDrawable(CalimaWidget.icon(code[k], day[k])).mutate();
            int size = (int) (icon * dp), left = (int) (x[k] - size / 2f), upper = (int) ((label + 2) * dp);
            symbol.setBounds(left, upper, left + size, upper + size);
            symbol.draw(ink);
            ink.drawText(Math.round(t[k]) + "°", x[k], y[k] - 5 * dp, c.text(value, true, 255));
            c.canvas[1].drawCircle(x[k], y[k], 2.6f * dp, paint(255));
        }
        return c;
    }
}
