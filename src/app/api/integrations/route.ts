import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getSupabaseAdminClient,
  resolveSupabaseUserId,
  mapAccountFromDb,
} from "@/lib/supabase/admin";
import {
  prisma,
  isDatabaseConfigured,
  readLocalStore,
  writeLocalStore,
  ConnectedAccountRecord,
} from "@/lib/prisma";
import { replizPublisher, maskApiKey } from "@/lib/publishers/repliz";

const ConnectInputSchema = z.object({
  action: z
    .enum([
      "TEST_CONNECTION",
      "SYNC_REPLIZ",
      "ADD_MANUAL",
      "TOGGLE_STATUS",
      "AUTHORIZE",
      "CONNECT_OAUTH",
    ])
    .default("SYNC_REPLIZ"),
  apiKey: z.string().optional(),
  provider: z.enum(["REPLIZ", "CUSTOM"]).default("REPLIZ"),
  platform: z.enum(["TIKTOK", "SHOPEE"]).optional(),
  accountName: z.string().optional(),
  externalAccountId: z.string().optional(),
  redirect: z.string().url().optional(),
  code: z.string().optional(),
  id: z.string().optional(),
  isConnected: z.boolean().optional(),
});

export async function GET() {
  try {
    const store = readLocalStore();
    const localSanitized = store.connectedAccounts.map((acc) => ({
      ...acc,
      maskedApiKey: maskApiKey(acc.apiKey),
    }));

    const supabase = await getSupabaseAdminClient();
    if (supabase) {
      const { data: rows, error } = await supabase
        .from("connected_accounts")
        .select("*")
        .order("created_at", { ascending: false });

      if (!error && rows) {
        const dbSanitized = rows.map((r) => {
          const acc = mapAccountFromDb(r);
          return {
            ...acc,
            maskedApiKey: maskApiKey(acc.apiKey),
          };
        });
        const seenIds = new Set(dbSanitized.map((a) => a.id));
        const merged = [
          ...dbSanitized,
          ...localSanitized.filter((a) => !seenIds.has(a.id)),
        ];
        return NextResponse.json({
          accounts: merged,
          provider: "supabase",
        });
      }
    }

    if (isDatabaseConfigured()) {
      const accounts = (await prisma.connectedAccount.findMany({
        orderBy: { createdAt: "desc" },
      })) as Array<{ apiKey: string; [key: string]: unknown }>;

      const sanitized = accounts.map((acc) => ({
        ...acc,
        maskedApiKey: maskApiKey(acc.apiKey),
      }));

      return NextResponse.json({ accounts: sanitized });
    }

    return NextResponse.json({ accounts: localSanitized });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal memuat akun terhubung",
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = ConnectInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Input tidak valid" },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // 1. Test Connection ke Repliz
    if (data.action === "TEST_CONNECTION") {
      if (!data.apiKey) {
        return NextResponse.json(
          { error: "Masukkan API Key Repliz terlebih dahulu" },
          { status: 400 }
        );
      }
      const testResult = await replizPublisher.testConnection(data.apiKey);
      return NextResponse.json(testResult, {
        status: testResult.connected ? 200 : 400,
      });
    }

    // 1b. OAuth langsung ke TikTok / Shopee lewat Repliz (Gold+)
    if (data.action === "AUTHORIZE") {
      if (!data.apiKey || !data.platform || !data.redirect) {
        return NextResponse.json(
          { error: "Key Repliz, platform, dan redirect wajib diisi" },
          { status: 400 }
        );
      }
      try {
        const url = await replizPublisher.getAuthorizeUrl(
          data.apiKey,
          data.platform,
          data.redirect
        );
        return NextResponse.json({ url });
      } catch (err) {
        return NextResponse.json(
          { error: err instanceof Error ? err.message : "Gagal membuka otorisasi" },
          { status: 400 }
        );
      }
    }

    if (data.action === "CONNECT_OAUTH") {
      if (!data.apiKey || !data.platform || !data.code) {
        return NextResponse.json(
          { error: "Key Repliz, platform, dan code wajib diisi" },
          { status: 400 }
        );
      }
      try {
        await replizPublisher.connectAccount(data.apiKey, data.platform, data.code);
      } catch (err) {
        return NextResponse.json(
          { error: err instanceof Error ? err.message : "Gagal menghubungkan akun" },
          { status: 400 }
        );
      }
      // lanjut ke sinkronisasi di bawah agar akun baru langsung muncul
    }

    const supabase = await getSupabaseAdminClient();

    // 2. Toggle status Connected / Disconnected
    if (data.action === "TOGGLE_STATUS" && data.id) {
      if (supabase) {
        const { data: updatedRow, error } = await supabase
          .from("connected_accounts")
          .update({ is_connected: data.isConnected ?? true })
          .eq("id", data.id)
          .select("*")
          .single();

        if (!error && updatedRow) {
          const mapped = mapAccountFromDb(updatedRow);
          return NextResponse.json({
            account: { ...mapped, maskedApiKey: maskApiKey(mapped.apiKey) },
            provider: "supabase",
          });
        }
      }

      const store = readLocalStore();
      const idx = store.connectedAccounts.findIndex((a) => a.id === data.id);
      if (idx === -1) {
        return NextResponse.json(
          { error: "Akun tidak ditemukan" },
          { status: 404 }
        );
      }
      store.connectedAccounts[idx].isConnected =
        data.isConnected ?? !store.connectedAccounts[idx].isConnected;
      store.connectedAccounts[idx].updatedAt = new Date().toISOString();
      writeLocalStore(store);

      return NextResponse.json({
        account: {
          ...store.connectedAccounts[idx],
          maskedApiKey: maskApiKey(store.connectedAccounts[idx].apiKey),
        },
      });
    }

    // 3. Tambah akun manual spesifik
    if (data.action === "ADD_MANUAL") {
      if (!data.apiKey || !data.accountName || !data.platform) {
        return NextResponse.json(
          { error: "Nama akun, platform, dan API Key wajib diisi" },
          { status: 400 }
        );
      }

      const extId =
        data.externalAccountId ||
        `repliz_${data.platform.toLowerCase()}_${Date.now()}`;
      const now = new Date().toISOString();

      if (supabase) {
        const userId = await resolveSupabaseUserId(supabase);
        const { data: insertedRow, error } = await supabase
          .from("connected_accounts")
          .insert({
            user_id: userId,
            provider: data.provider,
            platform: data.platform,
            account_name: data.accountName,
            api_key: data.apiKey,
            external_account_id: extId,
            is_connected: true,
          })
          .select("*")
          .single();

        if (!error && insertedRow) {
          const mapped = mapAccountFromDb(insertedRow);
          return NextResponse.json(
            {
              account: { ...mapped, maskedApiKey: maskApiKey(mapped.apiKey) },
              provider: "supabase",
            },
            { status: 201 }
          );
        }
      }

      const store = readLocalStore();
      const newAcc: ConnectedAccountRecord = {
        id: `acc_${Date.now()}`,
        userId: "user_default",
        provider: data.provider,
        platform: data.platform,
        accountName: data.accountName,
        apiKey: data.apiKey,
        externalAccountId: extId,
        isConnected: true,
        createdAt: now,
        updatedAt: now,
      };
      store.connectedAccounts.unshift(newAcc);
      writeLocalStore(store);

      return NextResponse.json(
        {
          account: { ...newAcc, maskedApiKey: maskApiKey(newAcc.apiKey) },
        },
        { status: 201 }
      );
    }

    // 4. Sinkronisasi otomatis semua akun TikTok & Shopee dari Repliz API Key
    if (!data.apiKey || data.apiKey.trim().length < 6) {
      return NextResponse.json(
        { error: "Masukkan API Key Repliz yang valid (min. 6 karakter)" },
        { status: 400 }
      );
    }

    const remoteAccounts = await replizPublisher.listAccounts(data.apiKey);
    const now = new Date().toISOString();

    if (supabase) {
      const userId = await resolveSupabaseUserId(supabase);
      for (const rem of remoteAccounts) {
        const { data: existingRow } = await supabase
          .from("connected_accounts")
          .select("id")
          .eq("external_account_id", rem.externalAccountId)
          .maybeSingle();

        if (existingRow) {
          await supabase
            .from("connected_accounts")
            .update({
              api_key: data.apiKey,
              is_connected: true,
              account_name: rem.accountName,
            })
            .eq("id", existingRow.id);
        } else {
          await supabase.from("connected_accounts").insert({
            user_id: userId,
            provider: "REPLIZ",
            platform: rem.platform,
            account_name: rem.accountName,
            api_key: data.apiKey,
            external_account_id: rem.externalAccountId,
            is_connected: true,
          });
        }
      }

      const { data: allRows } = await supabase
        .from("connected_accounts")
        .select("*")
        .order("created_at", { ascending: false });

      if (allRows) {
        return NextResponse.json({
          message: `${remoteAccounts.length} akun TikTok & Shopee berhasil disinkronkan ke Supabase.`,
          accounts: allRows.map((r) => {
            const acc = mapAccountFromDb(r);
            return { ...acc, maskedApiKey: maskApiKey(acc.apiKey) };
          }),
          provider: "supabase",
        });
      }
    }

    const store = readLocalStore();
    const syncedLocal: ConnectedAccountRecord[] = [];

    for (const rem of remoteAccounts) {
      const idx = store.connectedAccounts.findIndex(
        (a) => a.externalAccountId === rem.externalAccountId
      );
      if (idx !== -1) {
        store.connectedAccounts[idx] = {
          ...store.connectedAccounts[idx],
          apiKey: data.apiKey,
          accountName: rem.accountName,
          isConnected: rem.isConnected,
          updatedAt: now,
        };
        syncedLocal.push(store.connectedAccounts[idx]);
      } else {
        const created: ConnectedAccountRecord = {
          id: `acc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          userId: "user_default",
          provider: "REPLIZ",
          platform: rem.platform,
          accountName: rem.accountName,
          apiKey: data.apiKey,
          externalAccountId: rem.externalAccountId,
          isConnected: rem.isConnected,
          createdAt: now,
          updatedAt: now,
        };
        store.connectedAccounts.unshift(created);
        syncedLocal.push(created);
      }
    }

    writeLocalStore(store);
    return NextResponse.json({
      message: `${syncedLocal.length} akun TikTok & Shopee berhasil disinkronkan dari Repliz.`,
      accounts: store.connectedAccounts.map((a) => ({
        ...a,
        maskedApiKey: maskApiKey(a.apiKey),
      })),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gagal memproses integrasi Repliz",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json(
        { error: "ID akun diperlukan" },
        { status: 400 }
      );
    }

    const supabase = await getSupabaseAdminClient();
    if (supabase) {
      await supabase.from("connected_accounts").delete().eq("id", id);
    }

    const store = readLocalStore();
    store.connectedAccounts = store.connectedAccounts.filter(
      (a) => a.id !== id
    );
    writeLocalStore(store);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Gagal menghapus koneksi",
      },
      { status: 500 }
    );
  }
}

