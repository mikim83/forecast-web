/** Modelo que más acierta en cada país (scripts/verify_models.py) y cómo se mezcla con la selección automática. */
import table from '../data/models.json';

const countries = table.countries as Record<string, { model: string; improvement: number }>;
export const modelFor = (cc?: string) => (cc ? countries[cc]?.model : undefined);

export const MODEL_NAMES: Record<string, string> = {
  ecmwf_ifs025: 'ECMWF IFS', gfs_seamless: 'NOAA GFS', icon_seamless: 'DWD ICON', meteofrance_seamless: 'Météo-France',
  ukmo_seamless: 'UK Met Office', gem_seamless: 'GEM (Canada)', jma_seamless: 'JMA', metno_seamless: 'MET Norway',
  knmi_seamless: 'KNMI', dmi_seamless: 'DMI', meteoswiss_icon_seamless: 'MeteoSwiss ICON',
  italia_meteo_arpae_icon_2i: 'ItaliaMeteo ICON-2I', cma_grapes_global: 'CMA GRAPES',
};

// Solo lo que se ha verificado (temperatura y viento) y lo que va unido a ello
export const VERIFIED = {
  current: 'temperature_2m,apparent_temperature,wind_speed_10m,wind_direction_10m,wind_gusts_10m',
  hourly: 'temperature_2m,wind_speed_10m,wind_direction_10m',
  daily: 'temperature_2m_max,temperature_2m_min,wind_speed_10m_max,wind_direction_10m_dominant',
};

/** Sustituye en la previsión automática lo verificado, solo en el horizonte verificado (48 h). */
export function merge(base: any, mine: any) {
  const out = { ...base };
  for (const section of Object.keys(VERIFIED) as (keyof typeof VERIFIED)[]) {
    const merged = { ...base[section] };
    for (const name of VERIFIED[section].split(',')) {
      const value = mine[section]?.[name];
      if (value == null || merged[name] == null) continue;
      if (!Array.isArray(value)) merged[name] = value;
      else {
        // Se empareja por fecha, no por posición
        const byTime = new Map(mine[section].time.map((t: string, i: number) => [t, value[i]]));
        const limit = section === 'daily' ? 2 : Infinity;
        merged[name] = merged[name].map((v: unknown, i: number) => (i < limit ? byTime.get(base[section].time[i]) ?? v : v));
      }
    }
    out[section] = merged;
  }
  return out;
}
