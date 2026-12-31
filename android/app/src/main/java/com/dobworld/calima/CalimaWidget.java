package com.dobworld.calima;

import android.annotation.TargetApi;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.SizeF;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;

public class CalimaWidget extends AppWidgetProvider {
    private static final long STALE = 3 * 3600_000L;

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) render(context, manager, id, false);
        CalimaJob.schedule(context);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        render(context, manager, id, false);
    }

    @Override
    public void onDeleted(Context context, int[] ids) {
        SharedPreferences.Editor e = Calima.prefs(context).edit();
        for (int id : ids) e.remove("city." + id).remove("json." + id).remove("at." + id);
        e.apply();
    }

    /** Descarga y pinta un widget. No llamar desde el hilo principal. */
    static void update(Context context, AppWidgetManager manager, int id) {
        long city = Calima.cityOf(context, id);
        if (city == Here.FOLLOW) city = Here.city(context);
        boolean failed = false;
        if (city != 0) {
            try {
                String json = Calima.get(Calima.WEB + "/api/forecast/" + city + ".json?lang=" + Calima.lang());
                JSONObject data = new JSONObject(json); // no se guarda una respuesta incompleta
                data.getJSONObject("current");
                data.getJSONObject("hourly").getJSONArray("time");
                data.getJSONObject("daily");
                data.getJSONObject("place").getString("name");
                data.getLong("utc_offset_seconds");
                Calima.prefs(context).edit().putString("json." + id, json).putLong("at." + id, System.currentTimeMillis()).apply();
            } catch (Exception e) {
                failed = true;
            }
        }
        render(context, manager, id, failed);
    }

    private static void render(Context context, AppWidgetManager manager, int id, boolean failed) {
        Bundle options = manager.getAppWidgetOptions(id);
        if (Build.VERSION.SDK_INT >= 31) {
            @SuppressWarnings("deprecation")
            ArrayList<SizeF> sizes = options.getParcelableArrayList(AppWidgetManager.OPTION_APPWIDGET_SIZES);
            if (sizes != null && !sizes.isEmpty()) {
                manager.updateAppWidget(id, bySize(context, id, sizes, failed));
                return;
            }
        }
        boolean portrait = context.getResources().getConfiguration().orientation == Configuration.ORIENTATION_PORTRAIT;
        int width = options.getInt(portrait ? AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH : AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH);
        int height = options.getInt(portrait ? AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT : AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT);
        manager.updateAppWidget(id, build(context, id, width > 0 ? width : 320, height > 0 ? height : 150, failed));
    }

    @TargetApi(31)
    private static RemoteViews bySize(Context context, int id, List<SizeF> sizes, boolean failed) {
        Map<SizeF, RemoteViews> all = new HashMap<>();
        for (SizeF s : sizes) all.put(s, build(context, id, s.getWidth(), s.getHeight(), failed));
        return new RemoteViews(all);
    }

    private static RemoteViews build(Context context, int id, float width, float height, boolean failed) {
        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget);
        boolean tall = height >= 130;
        float scale = fit(context, views, width, height, tall);
        // Lo que queda para la gráfica tras la cabecera y el tiempo actual
        float chartWidth = width - 28, chartHeight = height - 32 - 75 * scale * Math.max(1f, context.getResources().getConfiguration().fontScale);

        long city = Calima.cityOf(context, id);
        boolean follows = city == Here.FOLLOW;
        if (follows) city = Calima.prefs(context).getLong("here.city", 0);
        String json = Calima.prefs(context).getString("json." + id, null);
        long at = Calima.prefs(context).getLong("at." + id, 0);
        long shown = city;
        if (json != null) {
            try {
                shown = new JSONObject(json).getJSONObject("place").getLong("id");
            } catch (JSONException e) {
                json = null;
            }
        }
        Intent open = city == 0
                ? new Intent(context, MainActivity.class).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
                : new Intent(Intent.ACTION_VIEW, Uri.parse(Calima.WEB + "/" + Calima.lang() + "/" + kind() + "/x-" + shown));
        views.setOnClickPendingIntent(android.R.id.background,
                PendingIntent.getActivity(context, id, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        // Tocar la hora de actualización vuelve a pedir los datos
        Intent again = new Intent(context, CalimaWidget.class).setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
                .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, new int[]{id});
        views.setOnClickPendingIntent(R.id.updated,
                PendingIntent.getBroadcast(context, id, again, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));

        boolean data = city != 0 && json != null;
        views.setViewVisibility(R.id.chart, tall && data ? View.VISIBLE : View.GONE);
        if (city == 0) {
            views.setTextViewText(R.id.condition, context.getString(follows ? R.string.no_location : R.string.tap_to_choose));
        } else if (json == null) {
            views.setTextViewText(R.id.condition, context.getString(failed ? R.string.offline : R.string.loading));
            views.setTextViewText(R.id.updated, "↻");
        } else {
            try {
                fill(context, views, new JSONObject(json), at, follows, tall ? chartWidth : 0, chartHeight, scale);
                // Sin «permitir siempre», la posición no se renueva con la app cerrada
                if (follows && !Here.allowedAlways(context)) views.setTextViewText(R.id.updated, "⚠ ↻");
            } catch (JSONException e) {
                views.setTextViewText(R.id.condition, context.getString(R.string.offline));
            }
        }
        return views;
    }

    /** Ajusta letra e icono al tamaño, para no dejar huecos ni cortar texto. Devuelve la escala aplicada. */
    private static float fit(Context context, RemoteViews views, float width, float height, boolean tall) {
        // Con letra 1x la parte de arriba pide unos 290 dp de ancho; con gráfica, 160 de alto (68 sin ella), más márgenes
        float scale = Math.min(width / 290f, (height - 28) / (tall ? 160f : 68f));
        float font = context.getResources().getConfiguration().fontScale;
        scale = Math.max(0.65f, Math.min(1.7f, scale)) / Math.max(1f, font);

        size(views, scale, 13, R.id.city);
        size(views, scale, 12, R.id.updated);
        size(views, scale, 44, R.id.temp);
        size(views, scale, 16, R.id.condition);
        size(views, scale, 15, R.id.max, R.id.min, R.id.extra);
        if (Build.VERSION.SDK_INT >= 31) square(views, 40 * scale, R.id.icon);
        return scale;
    }

    private static void size(RemoteViews views, float scale, float sp, int... ids) {
        for (int id : ids) views.setTextViewTextSize(id, TypedValue.COMPLEX_UNIT_SP, sp * scale);
    }

    @TargetApi(31)
    private static void square(RemoteViews views, float dp, int... ids) {
        for (int id : ids) {
            views.setViewLayoutWidth(id, dp, TypedValue.COMPLEX_UNIT_DIP);
            views.setViewLayoutHeight(id, dp, TypedValue.COMPLEX_UNIT_DIP);
        }
    }

    private static void fill(Context context, RemoteViews views, JSONObject data, long at, boolean follows, float chartWidth, float chartHeight, float scale) throws JSONException {
        JSONObject now = data.getJSONObject("current"), hourly = data.getJSONObject("hourly"), daily = data.getJSONObject("daily");
        boolean stale = System.currentTimeMillis() - at > STALE;
        String when = new SimpleDateFormat("HH:mm", Locale.ROOT).format(new Date(at));
        views.setTextViewText(R.id.updated, (stale ? context.getString(R.string.stale) + " " : "↻ ") + when);
        views.setTextViewText(R.id.city, (follows ? "➤ " : "") + data.getJSONObject("place").getString("name"));
        views.setTextViewText(R.id.temp, degrees(now.getDouble("temperature_2m")));
        views.setImageViewResource(R.id.icon, icon(now.getInt("weather_code"), now.optInt("is_day", 1) == 1));
        views.setTextViewText(R.id.condition, label(now.getInt("weather_code")));
        views.setTextViewText(R.id.max, "↑" + degrees(daily.getJSONArray("temperature_2m_max").getDouble(0)));
        views.setTextViewText(R.id.min, "↓" + degrees(daily.getJSONArray("temperature_2m_min").getDouble(0)));
        views.setTextViewText(R.id.extra, "☂ " + daily.getJSONArray("precipitation_probability_max").optInt(0, 0) + "%");

        // Las horas vienen en hora local del lugar: se buscan las siguientes a la actual de allí
        SimpleDateFormat local = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm", Locale.ROOT);
        local.setTimeZone(TimeZone.getTimeZone("UTC"));
        String there = local.format(new Date(System.currentTimeMillis() + data.getLong("utc_offset_seconds") * 1000L));
        JSONArray time = hourly.getJSONArray("time");
        int first = 0;
        while (first < time.length() && time.getString(first).compareTo(there) <= 0) first++;

        if (chartWidth <= 0 || chartHeight < 40) {
            views.setViewVisibility(R.id.chart, View.GONE);
            return;
        }
        Chart chart = Chart.draw(context, data, first, chartWidth, chartHeight, scale);
        if (chart == null) return;
        int[] ids = {R.id.chart_land, R.id.chart_ridge, R.id.chart_rain, R.id.chart_ink};
        for (int k = 0; k < ids.length; k++) views.setImageViewBitmap(ids[k], chart.layers[k]);
    }

    private static String degrees(double v) {
        return Math.round(v) + "°";
    }

    private static String kind() {
        switch (Calima.lang()) {
            case "es": return "tiempo";
            case "ca": return "temps";
            default: return "weather";
        }
    }

    static int icon(int code, boolean day) {
        if (code <= 1) return day ? R.drawable.w_clear : R.drawable.w_night;
        if (code == 2) return day ? R.drawable.w_partly : R.drawable.w_partly_night;
        if (code == 45 || code == 48) return R.drawable.w_fog;
        if (code >= 51 && code <= 57) return R.drawable.w_drizzle;
        if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return R.drawable.w_rain;
        if ((code >= 71 && code <= 77) || code == 85 || code == 86) return R.drawable.w_snow;
        if (code >= 95) return R.drawable.w_storm;
        return R.drawable.w_cloud;
    }

    private static String label(int code) {
        String[] t;
        if (code == 0) t = new String[]{"Serè", "Despejado", "Clear"};
        else if (code == 1) t = new String[]{"Quasi serè", "Casi despejado", "Mainly clear"};
        else if (code == 2) t = new String[]{"Intervals de núvols", "Intervalos nubosos", "Partly cloudy"};
        else if (code == 45 || code == 48) t = new String[]{"Boira", "Niebla", "Fog"};
        else if (code >= 51 && code <= 57) t = new String[]{"Plugim", "Llovizna", "Drizzle"};
        else if (code == 65 || code == 67 || code == 82) t = new String[]{"Pluja forta", "Lluvia fuerte", "Heavy rain"};
        else if ((code >= 61 && code <= 67) || code == 80 || code == 81) t = new String[]{"Pluja", "Lluvia", "Rain"};
        else if ((code >= 71 && code <= 77) || code == 85 || code == 86) t = new String[]{"Neu", "Nieve", "Snow"};
        else if (code >= 95) t = new String[]{"Tempesta", "Tormenta", "Thunderstorm"};
        else t = new String[]{"Cobert", "Cubierto", "Overcast"};
        return t[Calima.lang().equals("ca") ? 0 : Calima.lang().equals("es") ? 1 : 2];
    }
}
