import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button, PasswordField, Screen, ScreenHeader, Stack, Text, TextField } from '@/components/ui';
import { ar } from '@/i18n/ar';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { normalizeEgyptPhone, toE164 } from '@/lib/format';
import { getDeviceId, useAuth } from '@/stores/auth';

/** Phone + password. New accounts and forgotten passwords go through the SMS code. */
export default function LoginScreen() {
  const params = useLocalSearchParams<{ as?: string; phone?: string }>();
  const [phone, setPhone] = useState(params.phone ?? '');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState(false);
  const local = normalizeEgyptPhone(phone);

  const login = useMutation({
    mutationFn: async () => api.auth.login({ phone: toE164(local!), password, deviceId: await getDeviceId() }),
    // the root layout's Stack.Protected swaps the route tree once status changes
    onSuccess: (r) => useAuth.getState().signIn(r),
  });

  const submit = () => {
    setTouched(true);
    if (local && password && !login.isPending) login.mutate();
  };
  const go = (mode: 'signup' | 'reset') =>
    router.push({ pathname: '/phone', params: { mode, as: params.as, phone: local ?? '' } });

  return (
    <Screen
      keyboard
      header={<ScreenHeader />}
      footer={
        <Stack className="gap-2">
          <Button label={ar.auth.login} onPress={submit} loading={login.isPending} disabled={!phone || !password} />
          <Button label={ar.auth.newAccount} variant="outline" onPress={() => go('signup')} />
        </Stack>
      }>
      <Stack className="gap-5 pt-4">
        <Stack className="gap-1">
          <Text variant="display" accessibilityRole="header">
            {ar.auth.loginTitle}
          </Text>
          <Text tone="textMuted">{ar.auth.loginHint}</Text>
        </Stack>
        <TextField
          label={ar.auth.phoneLabel}
          prefix="+20"
          prefixIcon="🇪🇬"
          ltr
          value={phone}
          onChangeText={(t) => {
            setPhone(t);
            if (login.error) login.reset();
          }}
          placeholder={ar.auth.phonePlaceholder}
          keyboardType="phone-pad"
          textContentType="username"
          autoComplete="tel"
          autoFocus
          maxLength={14}
          error={touched && !local ? ar.auth.phoneInvalid : null}
        />
        <PasswordField
          label={ar.auth.password}
          value={password}
          onChangeText={(t) => {
            setPassword(t);
            if (login.error) login.reset();
          }}
          onSubmitEditing={submit}
          textContentType="password"
          autoComplete="current-password"
          returnKeyType="done"
          error={login.error ? errorMessage(login.error) : null}
        />
        <Button
          label={ar.auth.forgot}
          variant="ghost"
          size="md"
          fullWidth={false}
          onPress={() => go('reset')}
        />
      </Stack>
    </Screen>
  );
}
