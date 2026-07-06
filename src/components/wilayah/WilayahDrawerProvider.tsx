import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { getWilayahAggregate, type WilayahAggregate } from "@/lib/wilayah.functions";
import { WilayahDetailDrawer } from "./WilayahDetailDrawer";

type Ctx = { openWilayah: (nama: string, level?: string) => void };
const WilayahDrawerContext = createContext<Ctx | null>(null);

export function useWilayahDrawer() {
  const ctx = useContext(WilayahDrawerContext);
  if (!ctx) throw new Error("useWilayahDrawer must be used within WilayahDrawerProvider");
  return ctx;
}

export function WilayahDrawerProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<{ nama: string; level?: string } | null>(null);
  const { data } = useQuery({ queryKey: ["wilayah-agg"], queryFn: () => getWilayahAggregate(), enabled: !!target });

  const selected = useMemo<WilayahAggregate | null>(() => {
    if (!target || !data) return null;
    const needle = target.nama.toLowerCase();
    const exact = data.find((w) => w.nama.toLowerCase() === needle && (!target.level || w.level === target.level));
    if (exact) return exact;
    return data.find((w) => w.nama.toLowerCase() === needle) ?? null;
  }, [target, data]);

  const openWilayah = useCallback((nama: string, level?: string) => {
    setTarget({ nama, level });
  }, []);

  const value = useMemo(() => ({ openWilayah }), [openWilayah]);

  return (
    <WilayahDrawerContext.Provider value={value}>
      {children}
      <WilayahDetailDrawer wilayah={selected} onClose={() => setTarget(null)} />
    </WilayahDrawerContext.Provider>
  );
}