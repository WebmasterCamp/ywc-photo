// Photos are served straight from Google Drive (folders are shared "anyone with the link").
export const driveImage = (id: string, width: number) =>
  `https://lh3.googleusercontent.com/d/${id}=w${Math.min(2048, Math.ceil(width))}`;
export const driveFallback = (id: string, width: number) =>
  `https://drive.google.com/thumbnail?id=${id}&sz=w${Math.min(2048, Math.ceil(width))}`;
export const driveView = (id: string) => `https://drive.google.com/file/d/${id}/view`;
/** Original file (full resolution + EXIF). lh3 sends CORS *, so the browser can zip these itself. */
export const driveOriginal = (id: string) => `https://lh3.googleusercontent.com/d/${id}=s0`;
