import { Camera, Trash2 } from 'lucide-react-native';
import { useState } from 'react';

import { Button, Sheet, Stack, Text, toast } from '@/components/ui';
import { ar } from '@/i18n/ar';
import { errorMessage } from '@/lib/errors';
import { pickImage, uploadImage, type UploadTarget } from '@/lib/upload';

/**
 * Optional photo: pick one from the library (cropped to `aspect`), or remove the current one.
 * `attach` saves the uploaded media id on the entity (null = remove).
 */
export function PhotoSheet({
  visible,
  onClose,
  title,
  hint,
  hasPhoto,
  target,
  aspect = [1, 1],
  attach,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  hint?: string;
  hasPhoto: boolean;
  target: UploadTarget;
  aspect?: [number, number];
  attach: (mediaId: string | null) => Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<string | null | undefined>, done: string) => {
    setBusy(true);
    try {
      const mediaId = await fn();
      if (mediaId === undefined) return; // backed out of the picker
      await attach(mediaId);
      toast(done, 'success');
      onClose();
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const choose = () =>
    run(async () => {
      const asset = await pickImage(aspect);
      return asset ? uploadImage(asset, target) : undefined;
    }, ar.photo.saved);

  return (
    <Sheet visible={visible} onClose={busy ? () => {} : onClose}>
      <Stack className="gap-4 self-stretch">
        <Text variant="heading" align="center" accessibilityRole="header">
          {title}
        </Text>
        {hint ? (
          <Text tone="textMuted" align="center">
            {hint}
          </Text>
        ) : null}
        <Button label={hasPhoto ? ar.photo.change : ar.photo.choose} icon={Camera} loading={busy} onPress={choose} />
        {hasPhoto && (
          <Button
            label={ar.photo.remove}
            icon={Trash2}
            variant="danger"
            disabled={busy}
            onPress={() => run(async () => null, ar.photo.removed)}
          />
        )}
        <Button label={ar.common.cancel} variant="ghost" disabled={busy} onPress={onClose} />
      </Stack>
    </Sheet>
  );
}
