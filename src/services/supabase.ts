import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { installCryptoPolyfill } from '@/services/crypto-polyfill';

installCryptoPolyfill();

/**
 * The one Supabase client of the app.
 *
 * URL and anon key come from `EXPO_PUBLIC_SUPABASE_URL` and
 * `EXPO_PUBLIC_SUPABASE_ANON_KEY`. The anon key is meant to be public — it only
 * opens what the database's row-level-security policies open — so it is fine in
 * the bundle. The `service_role` key must NEVER be put in an `EXPO_PUBLIC_*`
 * variable or anywhere in the app.
 *
 * Without both variables there is no client (`supabase` is null) and the auth
 * screen says so instead of crashing at import time.
 */

// Trimmed: a CI secret pasted with a trailing newline makes iOS drop the whole `apikey` header.
const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();

export const isAuthConfigured = Boolean(url && anonKey);

export const supabase: SupabaseClient | null =
  url && anonKey
    ? createClient(url, anonKey, {
        auth: {
          storage: AsyncStorage,
          autoRefreshToken: true,
          persistSession: true,
          // There is no browser URL to read a session from; deep links are handled by hand.
          detectSessionInUrl: false,
          flowType: 'pkce',
        },
      })
    : null;
