import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button, PasswordField, Screen, ScreenHeader, Stack, Text, TextField } from '@/components/ui';
import { ar } from '@/i18n/ar';
import { api } from '@/lib/api';
import { errorCode, errorMessage } from '@/lib/errors';
import { normalizeEgyptPhone, toE164 } from '@/lib/format';
import { setPendingPassword } from '@/lib/pending-password';

const MIN_PASSWORD = 8;

/** New account (name too), or a forgotten password: phone + new password, then the SMS code confirms both. */
export default function PhoneScreen() {
  const params = useLocalSearchParams<{ mode?: string; as?: string; phone?: string }>();
  const reset = params.mode === 'reset';
  const [value, setValue] = useState(params.phone ?? '');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [touched, setTouched] = useState(false);
  const local = normalizeEgyptPhone(value);
  const badName = !reset && name.trim().length < 2;
  const tooShort = password.length < MIN_PASSWORD;
  const mismatch = confirm !== password;

  const send = useMutation({
    mutationFn: (phone: string) => api.auth.requestOtp(phone, reset ? undefined : 'SIGNUP'),
    onSuccess: (r, phone) => {
      const code = inviteCode.replace(/[\s-]+/g, '').toUpperCase();
      setPendingPassword(phone, password, reset ? undefined : name.trim(), reset || !code ? undefined : code);
      router.push({
        pathname: '/verify',
        params: { phone, resendIn: String(r.resendInSeconds), devCode: r.devCode ?? '' },
      });
    },
  });

  const submit = () => {
    setTouched(true);
    if (local && !badName && !tooShort && !mismatch && !send.isPending) send.mutate(toE164(local));
  };
  const toLogin = () => router.dismissTo({ pathname: '/login', params: { as: params.as, phone: local ?? '' } });
  const exists = !!send.error && errorCode(send.error) === 'ACCOUNT_EXISTS';

  return (
    <Screen
      keyboard
      header={<ScreenHeader />}
      footer={
        <Stack className="gap-2">
          <Button label={ar.auth.sendCode} onPress={submit} loading={send.isPending} disabled={!value || !password || (!reset && !name.trim())} />
          {!reset && (
            <Button label={ar.auth.haveAccount} variant={exists ? 'secondary' : 'ghost'} onPress={toLogin} />
          )}
        </Stack>
      }>
      <Stack className="gap-5 pt-4">
        <Stack className="gap-1">
          <Text variant="display" accessibilityRole="header">
            {reset ? ar.auth.resetTitle : ar.auth.signupTitle}
          </Text>
          <Text tone="textMuted">
            {reset
              ? ar.auth.resetSubtitle
              : params.as === 'barber'
                ? ar.auth.barberPhoneSubtitle
                : ar.auth.phoneSubtitle}
          </Text>
        </Stack>
        {!reset && (
          <TextField
            label={ar.auth.nameLabel}
            helper={ar.auth.nameSubtitle}
            value={name}
            onChangeText={setName}
            placeholder={ar.auth.namePlaceholder}
            textContentType="name"
            autoComplete="name"
            autoFocus
            maxLength={60}
            error={touched && badName ? ar.auth.nameInvalid : null}
          />
        )}
        <TextField
          label={ar.auth.phoneLabel}
          prefix="+20"
          prefixIcon="🇪🇬"
          ltr
          value={value}
          onChangeText={(t) => {
            setValue(t);
            if (send.error) send.reset();
          }}
          placeholder={ar.auth.phonePlaceholder}
          keyboardType="phone-pad"
          textContentType="username"
          autoComplete="tel"
          autoFocus={reset}
          maxLength={14}
          error={send.error ? errorMessage(send.error) : touched && !local ? ar.auth.phoneInvalid : null}
        />
        <PasswordField
          label={ar.auth.newPassword}
          helper={ar.auth.passwordShort}
          value={password}
          onChangeText={setPassword}
          textContentType="newPassword"
          autoComplete="new-password"
          error={touched && tooShort ? ar.auth.passwordShort : null}
        />
        <PasswordField
          label={ar.auth.confirmPassword}
          value={confirm}
          onChangeText={setConfirm}
          onSubmitEditing={submit}
          textContentType="newPassword"
          autoComplete="new-password"
          returnKeyType="done"
          error={touched && mismatch ? ar.auth.passwordMismatch : null}
        />
        {!reset && (
          <TextField
            label={ar.auth.inviteCodeLabel}
            helper={ar.auth.inviteCodeHelper}
            value={inviteCode}
            onChangeText={setInviteCode}
            placeholder={ar.auth.inviteCodePlaceholder}
            autoCapitalize="characters"
            autoCorrect={false}
            ltr
            maxLength={20}
          />
        )}
      </Stack>
    </Screen>
  );
}
