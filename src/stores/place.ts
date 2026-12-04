import * as Location from 'expo-location';
import { create } from 'zustand';

import { api, type CityRef } from '@/lib/api';
import { storage, StorageKeys } from '@/lib/storage';

type Coords = { lat: number; lng: number };
/** `denied`: no permission. `failed`: no GPS fix or no answer. `outside`: not near any Egyptian city. */
type PlaceStatus = 'idle' | 'locating' | 'ready' | 'denied' | 'failed' | 'outside';

interface PlaceState {
  status: PlaceStatus;
  /** the saved choice was read, so Home knows which city to ask for */
  loaded: boolean;
  city: CityRef | null;
  /** picked by hand: GPS no longer changes it */
  manual: boolean;
  coords: Coords | null;
  /** Home calls this: last choice first, then asks for the location unless the city was picked by hand. */
  load(): Promise<void>;
  /** Ask for the location and take its city. */
  locate(): Promise<void>;
  pick(city: CityRef): Promise<void>;
}

/** ~110 m: enough for distances, and nearby positions share the API's cache. */
const round = (n: number) => Math.round(n * 1000) / 1000;

/** A fix can hang forever indoors, so give up after a while. */
const FIX_TIMEOUT_MS = 10_000;
async function position(): Promise<Coords | null> {
  const last = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60_000, requiredAccuracy: 3000 });
  const pos =
    last ??
    (await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), FIX_TIMEOUT_MS)),
    ]));
  return pos && { lat: round(pos.coords.latitude), lng: round(pos.coords.longitude) };
}

const save = (city: CityRef, manual: boolean) => storage.set(StorageKeys.place, JSON.stringify({ city, manual }));

export const usePlace = create<PlaceState>((set, get) => {
  /** a hand pick (or a newer locate) while GPS is still working wins */
  let run = 0;
  return {
    status: 'idle',
    loaded: false,
    city: null,
    manual: false,
    coords: null,

    async load() {
      if (get().loaded) return;
      try {
        const raw = await storage.get(StorageKeys.place);
        if (raw) set(JSON.parse(raw) as Pick<PlaceState, 'city' | 'manual'>);
      } catch {
        // unreadable: start fresh
      }
      set({ loaded: true });
      if (get().manual) set({ status: 'ready' });
      else await get().locate();
    },

    async locate() {
      const mine = ++run;
      const done = (patch: Partial<PlaceState>) => {
        if (mine === run) set(patch);
      };
      set({ status: 'locating' });
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (!perm.granted) return done({ status: 'denied' });
        const coords = await position();
        if (!coords) return done({ status: 'failed' });
        const { city } = await api.places.locate(coords);
        if (mine !== run) return;
        if (!city) return done({ status: 'outside', coords });
        set({ status: 'ready', coords, city, manual: false });
        await save(city, false);
      } catch {
        done({ status: 'failed' });
      }
    },

    async pick(city) {
      run++;
      set({ status: 'ready', city, manual: true });
      await save(city, true);
    },
  };
});
