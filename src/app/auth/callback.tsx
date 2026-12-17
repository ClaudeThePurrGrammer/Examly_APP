import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { completeFromUrl } from '@/features/auth/auth-actions';
import { useTheme } from '@/hooks/use-theme';
import { router } from 'expo-router';

/**
 * Landing page of `examly://auth/callback?code=…` (the confirmation e-mail
 * link). On success the session store flips and the root layout moves on by
 * itself; this screen only has to trade the code for a session.
 */
export default function AuthCallback() {
  const theme = useTheme();
  const { code } = useLocalSearchParams<{ code?: string }>();
  const [failed, setFailed] = useState(false);
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    done.current = true;
    if (!code) {
      router.replace('/auth?link=invalid');
      return;
    }
    // Re-using the same URL machinery as the browser round trip keeps one code path.
    completeFromUrl(`examly://auth/callback?code=${encodeURIComponent(code)}`).then((result) => {
      if (result.ok) return;
      // Expired or already used: back to the login, which says so; any other failure stays here.
      if (result.code === 'invalid-link') router.replace('/auth?link=invalid');
      else setFailed(true);
    });
  }, [code]);

  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.spacing.lg,
        padding: theme.spacing.xl,
        backgroundColor: theme.colors.background,
      }}>
      <Text
        style={{
          ...theme.typeV2.body,
          color: theme.colors.text,
          textAlign: 'center',
        }}>
        {failed
          ? 'Non riesco a completare l’accesso. Controlla la connessione.'
          : 'Sto completando l’accesso…'}
      </Text>
      {failed ? <Button label="Torna all’accesso" onPress={() => router.replace('./index')} /> : null}
    </View>
  );
}
