"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { autoPublishAction } from "./actions";

/** Cek sekali saat aplikasi dibuka: jadwal lewat -> otomatis terbit. */
export default function AutoPublish() {
  const router = useRouter();

  useEffect(() => {
    let batal = false;
    autoPublishAction()
      .then((n) => {
        if (!batal && n > 0) router.refresh();
      })
      .catch(() => {});
    return () => {
      batal = true;
    };
  }, [router]);

  return null;
}
