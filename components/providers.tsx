"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { WagmiProvider, createConfig, http } from "wagmi";
import { coinbaseWallet, injected, walletConnect } from "wagmi/connectors";
import { BASE_CHAIN } from "@/lib/config";

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } }));
  const [config] = useState(() => {
    const projectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID;
    return createConfig({
      chains: [BASE_CHAIN],
      connectors: [
        injected({ target: "metaMask" }),
        injected(),
        coinbaseWallet({ appName: "EquityOS" }),
        ...(projectId ? [walletConnect({ projectId, showQrModal: true })] : []),
      ],
      transports: { [BASE_CHAIN.id]: http("/api/base-rpc", { timeout: 15_000, retryCount: 2 }) },
      ssr: true,
    });
  });
  return <WagmiProvider config={config}><QueryClientProvider client={queryClient}>{children}</QueryClientProvider></WagmiProvider>;
}
