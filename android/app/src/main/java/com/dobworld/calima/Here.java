package com.dobworld.calima;

import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.location.Address;
import android.location.Geocoder;
import android.location.Location;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Build;
import android.os.CancellationSignal;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

/**
 * La ciudad en la que está el teléfono. Las coordenadas no salen hacia Calima: el sistema
 * las traduce a un nombre de población y con él se busca la ciudad.
 */
final class Here {
    /** Valor de "ciudad" de un widget que sigue al teléfono. */
    static final long FOLLOW = -1;
    private static final float SAME_PLACE = 2000, NEAR = 40_000;

    static boolean allowed(Context c) {
        return c.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    static boolean allowedAlways(Context c) {
        return allowed(c) && (Build.VERSION.SDK_INT < 29
                || c.checkSelfPermission(Manifest.permission.ACCESS_BACKGROUND_LOCATION) == PackageManager.PERMISSION_GRANTED);
    }

    /** Id de la ciudad actual; si no se puede saber, la última conocida (0 = ninguna). No llamar desde el hilo principal. */
    static long city(Context context) {
        SharedPreferences p = Calima.prefs(context);
        long known = p.getLong("here.city", 0);
        try {
            Location at = locate(context);
            if (at == null) return known;
            Location last = new Location("guardada");
            last.setLatitude(Double.longBitsToDouble(p.getLong("here.lat", 0)));
            last.setLongitude(Double.longBitsToDouble(p.getLong("here.lon", 0)));
            if (known != 0 && at.distanceTo(last) < SAME_PLACE) return known;
            long found = lookup(context, at);
            if (found == 0) return known;
            p.edit().putLong("here.city", found)
                    .putLong("here.lat", Double.doubleToLongBits(at.getLatitude()))
                    .putLong("here.lon", Double.doubleToLongBits(at.getLongitude())).apply();
            return found;
        } catch (Exception e) {
            return known;
        }
    }

    @SuppressWarnings("MissingPermission")
    private static Location locate(Context context) throws InterruptedException {
        if (!allowed(context)) return null;
        LocationManager manager = context.getSystemService(LocationManager.class);
        Location best = null;
        for (String provider : manager.getProviders(true)) {
            try {
                Location l = manager.getLastKnownLocation(provider);
                if (l != null && (best == null || l.getTime() > best.getTime())) best = l;
            } catch (SecurityException e) {
                // algunos proveedores exigen la ubicación precisa: se prueban los demás
            }
        }
        // Una posición de hace menos de 20 minutos vale; si no, se pide una nueva
        if (best != null && System.currentTimeMillis() - best.getTime() < 20 * 60_000L) return best;
        if (Build.VERSION.SDK_INT >= 30) {
            String provider = Build.VERSION.SDK_INT >= 31 && manager.isProviderEnabled(LocationManager.FUSED_PROVIDER) ? LocationManager.FUSED_PROVIDER
                    : manager.isProviderEnabled(LocationManager.NETWORK_PROVIDER) ? LocationManager.NETWORK_PROVIDER : LocationManager.GPS_PROVIDER;
            AtomicReference<Location> fresh = new AtomicReference<>();
            CountDownLatch done = new CountDownLatch(1);
            CancellationSignal cancel = new CancellationSignal();
            manager.getCurrentLocation(provider, cancel, Runnable::run, l -> { fresh.set(l); done.countDown(); });
            if (!done.await(10, TimeUnit.SECONDS)) cancel.cancel();
            if (fresh.get() != null) return fresh.get();
        }
        return best;
    }

    @SuppressWarnings("deprecation")
    private static long lookup(Context context, Location at) throws Exception {
        if (!Geocoder.isPresent()) return 0;
        List<Address> list = new Geocoder(context).getFromLocation(at.getLatitude(), at.getLongitude(), 1);
        if (list == null || list.isEmpty()) return 0;
        Address a = list.get(0);
        for (String name : new String[]{a.getLocality(), a.getSubAdminArea()}) {
            if (name == null) continue;
            String url = "https://geocoding-api.open-meteo.com/v1/search?count=20&language=" + Calima.lang() + "&name=" + Uri.encode(name);
            JSONArray found = new JSONObject(Calima.get(url)).optJSONArray("results");
            long best = 0;
            float nearest = NEAR; // hay muchos pueblos con el mismo nombre
            for (int i = 0; found != null && i < found.length(); i++) {
                JSONObject c = found.getJSONObject(i);
                if (a.getCountryCode() != null && !a.getCountryCode().equalsIgnoreCase(c.optString("country_code"))) continue;
                float[] d = new float[1];
                Location.distanceBetween(at.getLatitude(), at.getLongitude(), c.getDouble("latitude"), c.getDouble("longitude"), d);
                if (d[0] < nearest) {
                    nearest = d[0];
                    best = c.getLong("id");
                }
            }
            if (best != 0) return best;
        }
        return 0;
    }
}
