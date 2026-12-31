package com.dobworld.calima;

import android.Manifest;
import android.app.Activity;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.inputmethod.EditorInfo;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

/** Elegir ciudad: al abrir la app (y añadir el widget) o al configurar uno ya puesto. */
public class MainActivity extends Activity {
    private int widget = AppWidgetManager.INVALID_APPWIDGET_ID;
    private LinearLayout results;
    private TextView status;
    private EditText query;
    private boolean wantsFollow, askedAlways;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        widget = getIntent().getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
        if (state != null) {
            wantsFollow = state.getBoolean("wantsFollow");
            askedAlways = state.getBoolean("askedAlways");
        }
        // Si se sale sin elegir, el lanzador no añade el widget
        setResult(RESULT_CANCELED);

        int pad = (int) (20 * getResources().getDisplayMetrics().density);
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(pad, pad, pad, pad);

        TextView title = text("CALIMA", 26, R.color.ink);
        title.setTypeface(title.getTypeface(), android.graphics.Typeface.BOLD);
        title.setLetterSpacing(0.14f);
        page.addView(title);
        page.addView(text(getString(R.string.intro), 15, R.color.soft));

        query = new EditText(this);
        query.setHint(R.string.search_hint);
        query.setSingleLine(true);
        query.setImeOptions(EditorInfo.IME_ACTION_SEARCH);
        query.setTextColor(getColor(R.color.ink));
        query.setHintTextColor(getColor(R.color.soft));
        query.setOnEditorActionListener((v, action, event) -> { search(); return true; });
        page.addView(query);
        Button button = new Button(this);
        button.setText(R.string.search);
        button.setOnClickListener(v -> search());
        page.addView(button);

        Button here = new Button(this);
        here.setText(R.string.use_location);
        here.setOnClickListener(v -> follow());
        page.addView(here);
        page.addView(text(getString(R.string.location_why), 13, R.color.soft));

        status = text("", 14, R.color.soft);
        page.addView(status);
        results = new LinearLayout(this);
        results.setOrientation(LinearLayout.VERTICAL);
        page.addView(results);

        ScrollView scroll = new ScrollView(this);
        scroll.setFitsSystemWindows(true);
        scroll.addView(page);
        setContentView(scroll);
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        state.putBoolean("wantsFollow", wantsFollow);
        state.putBoolean("askedAlways", askedAlways);
    }

    /** Primero el permiso de ubicación y después, aparte (así lo exige Android), el de "permitir siempre". */
    private void follow() {
        wantsFollow = true;
        if (!Here.allowed(this)) {
            requestPermissions(new String[]{Manifest.permission.ACCESS_COARSE_LOCATION}, 1);
        } else if (!Here.allowedAlways(this) && !askedAlways) {
            askedAlways = true;
            requestPermissions(new String[]{Manifest.permission.ACCESS_BACKGROUND_LOCATION}, 2);
        } else {
            wantsFollow = false;
            choose(Here.FOLLOW);
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (!wantsFollow) return;
        if (Here.allowed(this)) follow();
        else {
            wantsFollow = false;
            status.setText(R.string.no_location);
        }
    }

    private TextView text(String s, int sp, int color) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(sp);
        t.setTextColor(getColor(color));
        t.setPadding(0, 12, 0, 12);
        return t;
    }

    private void search() {
        String name = query.getText().toString().trim();
        if (name.length() < 2) return;
        status.setText(R.string.loading);
        results.removeAllViews();
        new Thread(() -> {
            try {
                String url = "https://geocoding-api.open-meteo.com/v1/search?count=8&language=" + Calima.lang() + "&name=" + Uri.encode(name);
                JSONArray found = new JSONObject(Calima.get(url)).optJSONArray("results");
                runOnUiThread(() -> show(found));
            } catch (Exception e) {
                runOnUiThread(() -> status.setText(R.string.offline));
            }
        }).start();
    }

    private void show(JSONArray found) {
        status.setText(found == null || found.length() == 0 ? getString(R.string.no_results) : "");
        results.removeAllViews();
        for (int i = 0; found != null && i < found.length(); i++) {
            JSONObject p = found.optJSONObject(i);
            String label = p.optString("name");
            for (String key : new String[]{"admin1", "country"}) {
                String more = p.optString(key);
                if (!more.isEmpty() && !label.contains(more)) label += " · " + more;
            }
            TextView row = text(label, 18, R.color.ink);
            row.setPadding(0, 28, 0, 28);
            long id = p.optLong("id");
            row.setOnClickListener((View v) -> choose(id));
            results.addView(row);
        }
    }

    private void choose(long city) {
        AppWidgetManager manager = AppWidgetManager.getInstance(this);
        Calima.prefs(this).edit().putLong("city.last", city).apply();
        results.removeAllViews();
        status.setText(R.string.loading);
        // La posición se toma ahora, con la app en pantalla, para que el widget ya tenga ciudad
        if (widget != AppWidgetManager.INVALID_APPWIDGET_ID) {
            Calima.prefs(this).edit().putLong("city." + widget, city).remove("json." + widget).apply();
            new Thread(() -> {
                CalimaWidget.update(getApplicationContext(), manager, widget);
                runOnUiThread(() -> {
                    setResult(RESULT_OK, new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widget));
                    finish();
                });
            }).start();
            return;
        }
        if (city == Here.FOLLOW) {
            new Thread(() -> {
                long found = Here.city(getApplicationContext());
                runOnUiThread(() -> {
                    status.setText(found == 0 ? R.string.no_location : Here.allowedAlways(this) ? R.string.added : R.string.only_in_use);
                    if (found != 0) pin(manager);
                });
            }).start();
            return;
        }
        status.setText(R.string.added);
        pin(manager);
    }

    private void pin(AppWidgetManager manager) {
        if (manager.isRequestPinAppWidgetSupported()) {
            // Al añadirse, el widget recibe su primera actualización y toma esta ciudad
            manager.requestPinAppWidget(new ComponentName(this, CalimaWidget.class), null, (PendingIntent) null);
        }
    }
}
