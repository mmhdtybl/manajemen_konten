import crypto from "crypto";
import fs from "fs";
import {
  DEFAULT_DRIVE_FOLDER_ID,
  DEFAULT_DRIVE_FOLDER_URL,
} from "@/lib/google-drive-url";

export {
  DEFAULT_DRIVE_FOLDER_ID,
  DEFAULT_DRIVE_FOLDER_URL,
};

export interface GoogleDriveConfig {
  folderId: string;
  folderUrl: string;
  isConfigured: boolean;
  authMethod: "SERVICE_ACCOUNT" | "OAUTH_REFRESH_TOKEN" | "DIRECT_ACCESS_TOKEN" | "NONE";
  serviceAccountEmail?: string;
}

export interface GoogleDriveUploadResult {
  fileId: string;
  name: string;
  viewUrl: string;
  previewUrl: string;
  directStreamUrl: string;
  folderId: string;
  folderUrl: string;
}

/**
 * Mendapatkan ID Folder Google Drive yang dikonfigurasi.
 */
export function getTargetDriveFolderId(): string {
  return (
    process.env.GOOGLE_DRIVE_FOLDER_ID?.trim() ||
    DEFAULT_DRIVE_FOLDER_ID
  );
}

/**
 * Mendapatkan URL Folder Google Drive tujuan.
 */
export function getTargetDriveFolderUrl(): string {
  const folderId = getTargetDriveFolderId();
  return `https://drive.google.com/drive/folders/${folderId}`;
}

/**
 * Mengurai kredensial Google Service Account dari environment variable.
 */
function parseServiceAccountCredentials(): { clientEmail: string; privateKey: string } | null {
  // 1. Coba dari GOOGLE_SERVICE_ACCOUNT_JSON (JSON string atau path file)
  const jsonStr = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();
  if (jsonStr) {
    try {
      let parsedJson: { client_email?: string; private_key?: string } = {};
      if (jsonStr.startsWith("{")) {
        parsedJson = JSON.parse(jsonStr);
      } else if (fs.existsSync(jsonStr)) {
        parsedJson = JSON.parse(fs.readFileSync(jsonStr, "utf-8"));
      }
      if (parsedJson.client_email && parsedJson.private_key) {
        return {
          clientEmail: parsedJson.client_email,
          privateKey: parsedJson.private_key.replace(/\\n/g, "\n"),
        };
      }
    } catch {
      // Parse gagal
    }
  }

  // 2. Coba dari GOOGLE_APPLICATION_CREDENTIALS path
  const appCredsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
  if (appCredsPath && fs.existsSync(appCredsPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(appCredsPath, "utf-8"));
      if (parsed.client_email && parsed.private_key) {
        return {
          clientEmail: parsed.client_email,
          privateKey: parsed.private_key.replace(/\\n/g, "\n"),
        };
      }
    } catch {
      // Parse gagal
    }
  }

  // 3. Coba dari kombinasi email dan private key langsung
  const email = (
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL ||
    process.env.GOOGLE_CLIENT_EMAIL
  )?.trim();
  const key = (
    process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY ||
    process.env.GOOGLE_PRIVATE_KEY
  )?.trim();

  if (email && key) {
    return {
      clientEmail: email,
      privateKey: key.replace(/\\n/g, "\n"),
    };
  }

  return null;
}

/**
 * Membuat JWT RS256 untuk Google Service Account dan menukarnya dengan Access Token.
 */
async function getAccessTokenFromServiceAccount(
  clientEmail: string,
  privateKey: string
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "RS256", typ: "JWT" };
  const claimSet = {
    iss: clientEmail,
    scope: "https://www.googleapis.com/auth/drive https://www.googleapis.com/auth/drive.file",
    aud: "https://oauth2.googleapis.com/token",
    exp: now + 3600,
    iat: now,
  };

  const encodedHeader = Buffer.from(JSON.stringify(header)).toString("base64url");
  const encodedClaim = Buffer.from(JSON.stringify(claimSet)).toString("base64url");

  const sign = crypto.createSign("RSA-SHA256");
  sign.update(`${encodedHeader}.${encodedClaim}`);
  const signature = sign.sign(privateKey, "base64url");
  const assertion = `${encodedHeader}.${encodedClaim}.${signature}`;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Gagal autentikasi Service Account Google: ${errorText}`);
  }

  const data = (await res.json()) as { access_token: string };
  return data.access_token;
}

/**
 * Menukar OAuth2 Refresh Token dengan Access Token baru.
 */
async function getAccessTokenFromRefreshToken(
  clientId: string,
  clientSecret: string,
  refreshToken: string
): Promise<string> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gagal refresh token Google OAuth: ${errText}`);
  }

  const data = (await res.json()) as { access_token: string };
  return data.access_token;
}

/**
 * Mendapatkan Access Token aktif untuk mengakses Google Drive API.
 */
export async function getGoogleDriveAccessToken(): Promise<string | null> {
  // 1. Direct Access Token jika ada
  const directToken = process.env.GOOGLE_DRIVE_ACCESS_TOKEN?.trim();
  if (directToken) return directToken;

  // 2. Service Account
  const sa = parseServiceAccountCredentials();
  if (sa) {
    try {
      return await getAccessTokenFromServiceAccount(sa.clientEmail, sa.privateKey);
    } catch (error) {
      console.error("[GoogleDrive] Error exchange Service Account token:", error);
    }
  }

  // 3. OAuth Refresh Token
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const refreshToken = (
    process.env.GOOGLE_REFRESH_TOKEN || process.env.GOOGLE_DRIVE_REFRESH_TOKEN
  )?.trim();

  if (clientId && clientSecret && refreshToken) {
    try {
      return await getAccessTokenFromRefreshToken(clientId, clientSecret, refreshToken);
    } catch (error) {
      console.error("[GoogleDrive] Error exchange OAuth refresh token:", error);
    }
  }

  return null;
}

/**
 * Memeriksa status konfigurasi Google Drive.
 */
export function getGoogleDriveConfig(): GoogleDriveConfig {
  const folderId = getTargetDriveFolderId();
  const folderUrl = getTargetDriveFolderUrl();

  const sa = parseServiceAccountCredentials();
  if (sa) {
    return {
      folderId,
      folderUrl,
      isConfigured: true,
      authMethod: "SERVICE_ACCOUNT",
      serviceAccountEmail: sa.clientEmail,
    };
  }

  if (
    process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_SECRET &&
    (process.env.GOOGLE_REFRESH_TOKEN || process.env.GOOGLE_DRIVE_REFRESH_TOKEN)
  ) {
    return {
      folderId,
      folderUrl,
      isConfigured: true,
      authMethod: "OAUTH_REFRESH_TOKEN",
    };
  }

  if (process.env.GOOGLE_DRIVE_ACCESS_TOKEN) {
    return {
      folderId,
      folderUrl,
      isConfigured: true,
      authMethod: "DIRECT_ACCESS_TOKEN",
    };
  }

  return {
    folderId,
    folderUrl,
    isConfigured: false,
    authMethod: "NONE",
  };
}

/**
 * Mengunggah file ke folder Google Drive tujuan (1ACiHHAM6iY4EY3Vd9R0VIZkrOikrsEyc).
 */
export async function uploadFileToGoogleDrive({
  buffer,
  fileName,
  mimeType = "video/mp4",
  folderId = getTargetDriveFolderId(),
}: {
  buffer: Buffer;
  fileName: string;
  mimeType?: string;
  folderId?: string;
}): Promise<GoogleDriveUploadResult> {
  const accessToken = await getGoogleDriveAccessToken();
  if (!accessToken) {
    throw new Error(
      "Kredensial Google Drive belum dikonfigurasi. Tambahkan GOOGLE_SERVICE_ACCOUNT_JSON atau GOOGLE_SERVICE_ACCOUNT_EMAIL & GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY ke environment."
    );
  }

  const boundary = `-------314159265358979323846_${Date.now()}`;
  const metadata = {
    name: fileName,
    parents: [folderId],
  };

  const metadataPart = Buffer.from(
    `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: ${mimeType}\r\n\r\n`
  );

  const closingPart = Buffer.from(`\r\n--${boundary}--`);
  const fullBody = Buffer.concat([metadataPart, buffer, closingPart]);

  const uploadRes = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,webViewLink,webContentLink",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
        "Content-Length": String(fullBody.length),
      },
      body: fullBody,
    }
  );

  if (!uploadRes.ok) {
    const errorMsg = await uploadRes.text();
    throw new Error(`Google Drive API Upload Error (${uploadRes.status}): ${errorMsg}`);
  }

  const fileData = (await uploadRes.json()) as {
    id: string;
    name: string;
    webViewLink?: string;
    webContentLink?: string;
  };

  const fileId = fileData.id;

  // Coba beri izin reader publik agar video bisa di-embed langsung ke preview web
  try {
    await fetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}/permissions?supportsAllDrives=true`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          role: "reader",
          type: "anyone",
        }),
      }
    );
  } catch {
    // Abaikan jika folder domain-restricted
  }

  const viewUrl =
    fileData.webViewLink ||
    `https://drive.google.com/file/d/${fileId}/view?usp=sharing`;
  const previewUrl = `https://drive.google.com/file/d/${fileId}/preview`;
  const directStreamUrl = `https://lh3.googleusercontent.com/d/${fileId}`;

  return {
    fileId,
    name: fileData.name || fileName,
    viewUrl,
    previewUrl,
    directStreamUrl,
    folderId,
    folderUrl: `https://drive.google.com/drive/folders/${folderId}`,
  };
}

/**
 * Menguji apakah akses ke folder Google Drive tujuan berhasil.
 */
export async function testGoogleDriveAccess(
  folderId = getTargetDriveFolderId()
): Promise<{
  success: boolean;
  message: string;
  folderId: string;
  folderName?: string;
  authMethod: string;
}> {
  const config = getGoogleDriveConfig();
  if (!config.isConfigured) {
    return {
      success: false,
      message:
        "Kredensial Google Drive belum disetel. Tambahkan Service Account JSON (GOOGLE_SERVICE_ACCOUNT_JSON) atau OAuth token di environment.",
      folderId,
      authMethod: config.authMethod,
    };
  }

  try {
    const token = await getGoogleDriveAccessToken();
    if (!token) {
      return {
        success: false,
        message: "Gagal mendapatkan access token Google Drive dari kredensial yang disetel.",
        folderId,
        authMethod: config.authMethod,
      };
    }

    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${folderId}?supportsAllDrives=true&fields=id,name,mimeType`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );

    if (!res.ok) {
      const err = await res.text();
      return {
        success: false,
        message: `Google Drive merespons HTTP ${res.status}: ${err}. Pastikan folder sudah dibagikan ke Service Account dengan izin Editor.`,
        folderId,
        authMethod: config.authMethod,
      };
    }

    const data = (await res.json()) as { id: string; name: string };
    return {
      success: true,
      message: `Berhasil terhubung ke folder Google Drive "${data.name}" (${data.id})`,
      folderId: data.id,
      folderName: data.name,
      authMethod: config.authMethod,
    };
  } catch (error) {
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Gagal menguji koneksi ke Google Drive",
      folderId,
      authMethod: config.authMethod,
    };
  }
}

