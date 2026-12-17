import { useMutation } from '@tanstack/react-query';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { Badge, Button, OtpInput, Screen, ScreenHeader, Stack, Text, toast } from '@/components/ui';
import { ar } from '@/i18n/ar';
import { api } from '@/lib/api';
import { errorMessage, errorMessages } from '@/lib/errors';
import { formatPhone } from '@/lib/format';
import {
  clearPendingPassword,
  getPendingName,
  getPendingPassword,
  getPendingReferralCode,
} from '@/lib/pending-password';
import { getDeviceId, useAuth } from '@/stores/auth';
import { Pressable } from '@/components/gluestack/pressable';
import { Box } from '@/components/gluestack/box';

export default function VerifyScreen() {
  const params = useLocalSearchParams<{ phone: string; resendIn?: string; devCode?: string }>();
  const phone = params.phone ?? '';
  const password = getPendingPassword(phone);
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState(params.devCode || '');
  const [cooldown, setCooldown] = useState(Number(params.resendIn) || 60);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const verify = useMutation({
    mutationFn: async (c: string) =>
      api.auth.verifyOtp({
        phone,
        code: c,
        deviceId: await getDeviceId(),
        password: getPendingPassword(phone) ?? undefined,
        name: getPendingName(phone),
        referralCode: getPendingReferralCode(phone),
      }),
    // the root layout's Stack.Protected swaps the route tree once status changes
    onSuccess: async (r) => {
      await useAuth.getState().signIn(r);
      clearPendingPassword();
      // the account is made either way; say so when the invite code didn't count
      if (r.referral && !r.referral.applied) {
        toast(ar.auth.inviteNotApplied(errorMessages[r.referral.error] ?? errorMessages.REFERRAL_CODE_INVALID), 'error');
      }
    },
    onError: () => setCode(''),
  });

  const resend = useMutation({
    mutationFn: () => api.auth.requestOtp(phone),
    onSuccess: (r) => {
      setCooldown(r.resendInSeconds);
      setDevCode(r.devCode ?? '');
      verify.reset();
    },
  });

  const onChange = (v: string) => {
    setCode(v);
    if (verify.error) verify.reset();
    if (v.length === 6) verify.mutate(v);
  };

  const error = verify.error ?? resend.error;

  // The app restarted on this screen, so the password is gone: start over rather than sign up without one.
  if (!password && !verify.isPending && !verify.isSuccess) return <Redirect href="/login" />;

  return (
    <Screen
      keyboard
      header={<ScreenHeader />}
      footer={
        <Button
          label={ar.auth.verify}
          onPress={() => verify.mutate(code)}
          loading={verify.isPending}
          disabled={code.length !== 6}
        />
      }>
      <Stack className="gap-6 pt-4">
        <Stack className="gap-1">
          <Text variant="title" accessibilityRole="header">
            {ar.auth.otpTitle}
          </Text>
          <Text tone="textMuted">{ar.auth.otpSubtitle(formatPhone(phone))}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.back()}
            hitSlop={10}
            className="min-h-8 justify-center self-start">
            <Text variant="label" tone="primary">
              {ar.auth.changeNumber}
            </Text>
          </Pressable>
        </Stack>

        <Stack className="gap-3">
          <OtpInput label={ar.auth.otpLabel} value={code} onChange={onChange} error={!!verify.error} autoFocus />
          {error && (
            <Text
              variant="caption"
              tone="danger"
              align="center"
              accessibilityRole="alert"
              accessibilityLiveRegion="polite">
              {errorMessage(error)}
            </Text>
          )}
          {devCode ? (
            <Box className="items-center">
              <Badge label={ar.auth.devCode(devCode)} tone="info" />
            </Box>
          ) : null}
        </Stack>

        <Box className="items-center">
          {cooldown > 0 ? (
            <Text variant="label" tone="textSubtle">
              {ar.auth.resendIn(cooldown)}
            </Text>
          ) : (
            <Button
              label={ar.auth.resend}
              variant="ghost"
              size="md"
              fullWidth={false}
              onPress={() => resend.mutate()}
              loading={resend.isPending}
            />
          )}
        </Box>
      </Stack>
    </Screen>
  );
}
