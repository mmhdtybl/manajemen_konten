import { NextResponse } from "next/server";
import {
  getGoogleDriveConfig,
  testGoogleDriveAccess,
} from "@/lib/google-drive";

/**
 * GET /api/storage/drive
 * Mengecek status folder Google Drive tujuan penyimpanan video.
 */
export async function GET() {
  const config = getGoogleDriveConfig();
  const test = config.isConfigured ? await testGoogleDriveAccess(config.folderId) : null;

  return NextResponse.json({
    folderId: config.folderId,
    folderUrl: config.folderUrl,
    isConfigured: config.isConfigured,
    authMethod: config.authMethod,
    serviceAccountEmail: config.serviceAccountEmail || null,
    connection: test,
  });
}
