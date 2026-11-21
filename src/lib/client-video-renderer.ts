/**
 * Clean 9:16 HD Vertical Lookbook Video Synthesizer
 * Merender frame hasil Gemini Multimodal AI / foto referensi yang diupload pengguna
 * menjadi file video vertikal 9:16 (720x1280) yang bersih tanpa watermark/teks prompt/border kasar,
 * lalu mengunggahnya ke Supabase Storage / public/uploads/videos.
 */

async function loadImageCorsSafe(
  src: string
): Promise<{ img: HTMLImageElement; objectUrl?: string } | null> {
  if (!src) return null;

  // 1. Coba fetch sebagai Blob terlebih dahulu agar bebas dari CORS canvas tainting
  if (src.startsWith("http://") || src.startsWith("https://")) {
    try {
      const res = await fetch(src, { mode: "cors" });
      if (res.ok) {
        const blob = await res.blob();
        const objectUrl = URL.createObjectURL(blob);
        const loaded = await new Promise<HTMLImageElement | null>((resolve) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
          img.src = objectUrl;
        });
        if (loaded) {
          return { img: loaded, objectUrl };
        }
        URL.revokeObjectURL(objectUrl);
      }
    } catch {
      // Fallback ke direct Image load di bawah
    }
  }

  return new Promise((resolve) => {
    const img = new Image();
    if (!src.startsWith("data:")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => resolve({ img });
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Menggambar gambar full-screen 9:16 dengan transformasi kamera/subjek yang mulus
 */
function drawFullBleed9x16(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
  opts: {
    scale: number;
    offsetX: number;
    offsetY: number;
    alpha?: number;
    horizontalPerspective?: number; // -1..1 simulasi rotasi/sway subjek
  }
) {
  ctx.save();
  ctx.globalAlpha = opts.alpha ?? 1;

  const imgRatio = img.width / Math.max(img.height, 1);
  const canvasRatio = w / Math.max(h, 1);

  // Gunakan blurred ambient backdrop terlebih dahulu jika rasio gambar asli lebih lebar (mis. 1:1 atau 4:5)
  if (Math.abs(imgRatio - canvasRatio) > 0.12) {
    let bgW = w;
    let bgH = h;
    if (imgRatio > canvasRatio) {
      bgH = h * 1.18;
      bgW = bgH * imgRatio;
    } else {
      bgW = w * 1.18;
      bgH = bgW / imgRatio;
    }
    const bgX = (w - bgW) / 2;
    const bgY = (h - bgH) / 2;
    ctx.filter = "blur(26px) brightness(0.78)";
    ctx.drawImage(img, bgX, bgY, bgW, bgH);
    ctx.filter = "none";
  }

  // Hitung ukuran cover proporsional 9:16
  let drawW = w;
  let drawH = h;
  if (imgRatio > canvasRatio) {
    // Jika foto 1:1 atau 4:5, tampilkan subjek penuh dari kepala hingga kaki dengan margin atas-bawah halus
    drawH = h * 0.96;
    drawW = drawH * imgRatio;
    if (drawW < w * 0.94) {
      drawW = w * 0.94;
      drawH = drawW / imgRatio;
    }
  } else {
    drawW = w;
    drawH = w / imgRatio;
  }

  const perspScaleX = 1 - Math.abs(opts.horizontalPerspective || 0) * 0.04;
  const finalW = drawW * opts.scale * perspScaleX;
  const finalH = drawH * opts.scale;

  const dx = (w - finalW) / 2 + opts.offsetX;
  const dy = (h - finalH) / 2 + opts.offsetY;

  ctx.drawImage(img, dx, dy, finalW, finalH);
  ctx.restore();
}

export async function synthesizeAndUploadMotionVideo(params: {
  contentItemId: string;
  title: string;
  promptTemplate: string;
  referenceImages: string[];
  variationIndex?: number;
}): Promise<string | null> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return null;
  }

  const validUrls = (params.referenceImages || []).filter(Boolean);
  if (validUrls.length === 0) return null;

  const loadedEntries = (
    await Promise.all(validUrls.map((u) => loadImageCorsSafe(u)))
  ).filter(
    (entry): entry is { img: HTMLImageElement; objectUrl?: string } =>
      entry !== null
  );

  if (loadedEntries.length === 0) return null;
  const loadedImages = loadedEntries.map((e) => e.img);

  const W = 720;
  const H = 1280;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const mimeCandidates = [
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
    "video/mp4",
  ];
  const selectedMime =
    mimeCandidates.find(
      (m) =>
        typeof MediaRecorder !== "undefined" &&
        MediaRecorder.isTypeSupported(m)
    ) || "";

  if (!selectedMime || typeof canvas.captureStream !== "function") {
    return null;
  }

  const stream = canvas.captureStream(30);
  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(stream, {
    mimeType: selectedMime,
    videoBitsPerSecond: 4_200_000,
  });

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const recordingDone = new Promise<Blob>((resolve) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: selectedMime }));
    };
  });

  recorder.start(100);

  // Durasi render 6 detik @ 30fps (180 frame) merepresentasikan 4 babak koreografi lookbook
  const durationMs = 6000;
  const fps = 30;
  const totalFrames = Math.round((durationMs / 1000) * fps);
  const varOffset = params.variationIndex ?? 0;

  // 4 babak sekuens aksi lookbook (0-3s walk back, 3-6s pose, 6-11s showcase turn, 11-15s walk forward)
  const totalBeats = Math.max(4, loadedImages.length);

  for (let frame = 0; frame < totalFrames; frame++) {
    const progress = frame / totalFrames; // 0..1
    const beatFloat = progress * totalBeats;
    const beatIndex = Math.min(Math.floor(beatFloat), totalBeats - 1);
    const beatT = beatFloat - beatIndex; // 0..1 di dalam babak
    const smoothT = easeInOutCubic(beatT);

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#09090B";
    ctx.fillRect(0, 0, W, H);

    const currImg =
      loadedImages[(beatIndex + varOffset) % loadedImages.length];
    const nextImg =
      loadedImages[(beatIndex + 1 + varOffset) % loadedImages.length];

    // Koreografi 4 babak sesuai prompt OOTD lookbook:
    // Beat 0 (0-3s): Subjek mundur ke tengah frame hingga full-body terlihat (scale 1.14 -> 1.0)
    // Beat 1 (3-6s): Berhenti & pose santai di tengah frame dengan sedikit head/body sway
    // Beat 2 (6-11s): Showcase detail & putaran 360 halus (pan & perspective shift)
    // Beat 3 (11-15s): Melangkah maju mendekati kamera statis (scale 1.0 -> 1.12)
    let scale = 1.04;
    let offsetX = 0;
    let offsetY = 0;
    let persp = 0;

    const beatMod = beatIndex % 4;
    if (beatMod === 0) {
      scale = 1.14 - smoothT * 0.13;
      offsetY = (1 - smoothT) * 22;
    } else if (beatMod === 1) {
      scale = 1.01 + Math.sin(beatT * Math.PI) * 0.025;
      offsetX = Math.sin(beatT * Math.PI) * 10;
      persp = Math.sin(beatT * Math.PI) * 0.35;
    } else if (beatMod === 2) {
      scale = 1.03 + Math.sin(beatT * Math.PI) * 0.04;
      offsetX = Math.cos(beatT * Math.PI * 2) * 16;
      persp = Math.sin(beatT * Math.PI * 2) * 0.75;
    } else {
      scale = 1.01 + smoothT * 0.11;
      offsetY = -smoothT * 16;
    }

    // Gambar frame utama full-bleed 9:16 tanpa border/teks
    drawFullBleed9x16(ctx, currImg, W, H, {
      scale,
      offsetX,
      offsetY,
      alpha: 1,
      horizontalPerspective: persp,
    });

    // Cross-dissolve mulus ke gambar berikutnya pada 20% akhir babak jika ada > 1 frame
    if (loadedImages.length > 1 && beatT > 0.78 && beatIndex < totalBeats - 1) {
      const fadeAlpha = easeInOutCubic((beatT - 0.78) / 0.22);
      drawFullBleed9x16(ctx, nextImg, W, H, {
        scale: 1.04,
        offsetX: 0,
        offsetY: 0,
        alpha: fadeAlpha,
        horizontalPerspective: 0,
      });
    }

    // Sentuhan natural studio vignette yang sangat tipis agar pencahayaan menyatu
    const vignette = ctx.createRadialGradient(
      W / 2,
      H / 2,
      W * 0.38,
      W / 2,
      H / 2,
      H * 0.65
    );
    vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
    vignette.addColorStop(1, "rgba(0, 0, 0, 0.18)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);

    await new Promise((r) => setTimeout(r, 1000 / fps));
  }

  recorder.stop();
  const videoBlob = await recordingDone;

  // Bersihkan ObjectURL sementara
  for (const entry of loadedEntries) {
    if (entry.objectUrl) {
      URL.revokeObjectURL(entry.objectUrl);
    }
  }

  if (!videoBlob || videoBlob.size === 0) return null;

  const ext = selectedMime.includes("mp4") ? "mp4" : "webm";
  const file = new File(
    [videoBlob],
    `ai-lookbook-9x16-${Date.now()}.${ext}`,
    {
      type: selectedMime.split(";")[0] || "video/webm",
    }
  );

  const formData = new FormData();
  formData.append("kind", "video");
  formData.append("file", file);

  const uploadRes = await fetch("/api/storage/upload", {
    method: "POST",
    body: formData,
  });
  if (!uploadRes.ok) return null;
  const uploadData = await uploadRes.json();
  const uploadedUrl: string | undefined = uploadData?.url;
  if (!uploadedUrl) return null;

  // Update videoUrl item konten di database / storage
  await fetch("/api/storage", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      id: params.contentItemId,
      videoUrl: uploadedUrl,
    }),
  });

  return uploadedUrl;
}
