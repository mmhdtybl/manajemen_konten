export const DEFAULT_DRIVE_FOLDER_ID = "1ACiHHAM6iY4EY3Vd9R0VIZkrOikrsEyc";
export const DEFAULT_DRIVE_FOLDER_URL = `https://drive.google.com/drive/folders/${DEFAULT_DRIVE_FOLDER_ID}`;

export function parseGoogleDriveFileId(url?: string | null): string | null {
  if (!url) return null;
  const match =
    url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    url.match(/[?&]id=([a-zA-Z0-9_-]+)/) ||
    url.match(/googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/);
  return match ? match[1] : null;
}

export function formatDriveStreamUrl(urlOrId: string): string {
  const fileId = parseGoogleDriveFileId(urlOrId) || urlOrId;
  return `https://lh3.googleusercontent.com/d/${fileId}`;
}
