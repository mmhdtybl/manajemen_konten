"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import { Toaster } from "sonner";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
    >
      {children}
      <Toaster
        position="bottom-right"
        toastOptions={{
          className:
            "border border-white/10 bg-[#111113] text-zinc-100 shadow-2xl",
        }}
      />
    </NextThemesProvider>
  );
}
