export async function compressProfileImage(file: File, size = 256): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a PNG, JPEG, or WebP image file.');
  }
  if (file.size > 6 * 1024 * 1024) {
    throw new Error('Image file must be under 6 MB.');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode selected image.'));
      el.src = bitmapUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas image processing is unavailable in this browser.');
    }

    const srcW = img.naturalWidth || size;
    const srcH = img.naturalHeight || size;
    const cropSize = Math.min(srcW, srcH);
    const sx = Math.max(0, (srcW - cropSize) / 2);
    const sy = Math.max(0, (srcH - cropSize) / 2);

    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(img, sx, sy, cropSize, cropSize, 0, 0, size, size);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    if (dataUrl.length > 140_000) {
      return canvas.toDataURL('image/jpeg', 0.65);
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export async function compressProjectThumbnail(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please upload a PNG, JPEG, or WebP image file.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image file must be under 10 MB.');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode selected thumbnail image.'));
      el.src = bitmapUrl;
    });

    const targetW = 960;
    const targetH = 600;
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas image processing is unavailable in this browser.');
    }

    const srcW = img.naturalWidth || targetW;
    const srcH = img.naturalHeight || targetH;
    const scale = Math.max(targetW / srcW, targetH / srcH);
    const drawW = srcW * scale;
    const drawH = srcH * scale;
    const dx = (targetW - drawW) / 2;
    const dy = (targetH - drawH) / 2;

    ctx.fillStyle = '#0B1220';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, dx, dy, drawW, drawH);

    for (const quality of [0.84, 0.72, 0.6, 0.48]) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= 135_000) {
        return dataUrl;
      }
    }

    // Fallback smaller resolution if image is extremely noisy
    const fallbackCanvas = document.createElement('canvas');
    fallbackCanvas.width = 768;
    fallbackCanvas.height = 480;
    const fctx = fallbackCanvas.getContext('2d');
    if (fctx) {
      fctx.fillStyle = '#0B1220';
      fctx.fillRect(0, 0, 768, 480);
      fctx.drawImage(canvas, 0, 0, 768, 480);
      return fallbackCanvas.toDataURL('image/jpeg', 0.65);
    }

    return canvas.toDataURL('image/jpeg', 0.45);
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
