import { useRef, useState, type ReactNode } from 'react';
import { useStore } from '../store/useStore';

/**
 * Camera / gallery picker wired to the shared store. Used by the place sheet and the
 * currency tab so both write the same Visit.photoId.
 */
export function usePhotoUpload(placeId: string) {
  const setPhoto = useStore((s) => s.setPhoto);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow picking the same file again
    if (!file) return;
    if (file.type && !file.type.startsWith('image/')) {
      setError('Please choose an image file.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await setPhoto(placeId, file);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the photo.');
    } finally {
      setBusy(false);
    }
  };

  const inputs: ReactNode = (
    <>
      {/* capture opens the camera directly on phones; desktop falls back to a file dialog */}
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={onFile} />
      <input ref={galleryRef} type="file" accept="image/*" hidden onChange={onFile} />
    </>
  );

  return {
    busy,
    error,
    openCamera: () => cameraRef.current?.click(),
    openGallery: () => galleryRef.current?.click(),
    inputs,
  };
}
