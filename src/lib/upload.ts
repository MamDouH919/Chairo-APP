import * as ImagePicker from 'expo-image-picker';

import { api, ApiError } from '@/lib/api';
import type { UploadPurpose } from '@/lib/api/types';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];

export interface UploadTarget {
  purpose: UploadPurpose;
  shopId?: string;
  barberId?: string;
}

/** Opens the photo library. null = the user backed out. */
export async function pickImage(aspect: [number, number]) {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect,
    quality: 0.8,
  });
  return res.canceled ? null : res.assets[0];
}

/**
 * presign → PUT to the bucket → complete → wait for the variants. Returns the media id to attach
 * (users/me, shops/:id, barbers/:id). Throws ApiError, so `errorMessage` can show it.
 */
export async function uploadImage(asset: ImagePicker.ImagePickerAsset, target: UploadTarget): Promise<string> {
  const blob = await (await fetch(asset.uri)).blob();
  const contentType = ALLOWED.includes(blob.type) ? blob.type : ALLOWED.includes(asset.mimeType ?? '') ? asset.mimeType! : 'image/jpeg';
  if (blob.size > MAX_BYTES) throw new ApiError('IMAGE_TOO_LARGE', 'Image is too large', 0);

  const p = await api.uploads.presign({ ...target, contentType, sizeBytes: blob.size });
  let put: Response;
  try {
    put = await fetch(p.uploadUrl, { method: 'PUT', headers: p.headers, body: blob });
  } catch {
    throw new ApiError('NETWORK', 'Upload failed', 0);
  }
  if (!put.ok) throw new ApiError('INTERNAL', `Upload failed (${put.status})`, put.status);

  for (let i = 0; i < 15; i++) {
    const s = await api.uploads.complete(p.key);
    if (s.status === 'READY') return s.mediaId;
    if (s.status === 'REJECTED') throw new ApiError('IMAGE_REJECTED', s.reason ?? 'Rejected', 0);
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new ApiError('INTERNAL', 'Image is still processing', 0);
}
