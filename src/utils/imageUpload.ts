import { MAX_COVER_URL_LENGTH } from './libraryRules';

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const TARGET_MAX_WIDTH = 360;
const TARGET_MAX_HEIGHT = 480;

export async function compressCoverImageFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('File harus berupa gambar (JPG, PNG, atau WebP).');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Ukuran file gambar maksimal 10 MB.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal membaca berkas gambar.'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Berkas gambar tidak valid atau rusak.'));
    image.src = dataUrl;
  });

  const scale = Math.min(TARGET_MAX_WIDTH / img.width, TARGET_MAX_HEIGHT / img.height, 1);
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Kanvas browser tidak tersedia untuk memproses gambar.');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const qualities = [0.82, 0.68, 0.52];
  for (const q of qualities) {
    const webpUrl = canvas.toDataURL('image/webp', q);
    if (webpUrl.startsWith('data:image/webp') && webpUrl.length <= MAX_COVER_URL_LENGTH) {
      return webpUrl;
    }
    const jpegUrl = canvas.toDataURL('image/jpeg', q);
    if (jpegUrl.length <= MAX_COVER_URL_LENGTH) {
      return jpegUrl;
    }
  }

  throw new Error('Gambar masih terlalu besar setelah kompresi. Gunakan gambar lain atau URL gambar.');
}
