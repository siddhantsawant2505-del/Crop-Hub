import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { FileText, Layers, BarChart3, Truck, Loader2 } from "lucide-react";
import { soilApi, cropApi, marketApi } from "@/lib/api";

const fadeUp = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { duration: 0.45 } } };

export default function Reports() {
  const [soilLogs, setSoilLogs] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [markets, setMarkets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.allSettled([soilApi.getAnalyses(), cropApi.getPlans(), marketApi.getAnalyses()])
      .then(([sRes, pRes, mRes]) => {
        if (sRes.status === "fulfilled") setSoilLogs(sRes.value.data?.data?.analyses || []);
        if (pRes.status === "fulfilled") setPlans(pRes.value.data?.data?.plans || []);
        if (mRes.status === "fulfilled") setMarkets(mRes.value.data?.data?.analyses || []);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <motion.div initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.08 } } }} className="space-y-6">
      <motion.div variants={fadeUp}>
        <div className="flex items-center gap-3 mb-1">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{ background: "rgba(0,232,122,0.1)", border: "1px solid rgba(0,232,122,0.2)" }}>
            <FileText className="w-4 h-4 text-emerald-accent" />
          </div>
          <h1 className="text-3xl font-outfit font-black" style={{ color: "rgb(var(--on-surface))" }}>Saved Reports & History</h1>
        </div>
        <p className="text-sm ml-11" style={{ color: "rgba(186,203,186,0.6)" }}>
          Review your past Terra soil diagnostics, Fathom crop plans, and Logistics market analyses.
        </p>
      </motion.div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-white/50 gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-accent" /> Loading reports...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <motion.div variants={fadeUp} className="glass-card rounded-2xl p-5 border border-white/5 space-y-3">
            <div className="flex items-center gap-2 mb-2">
              <Layers className="w-4 h-4 text-emerald-accent" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-white/70">Soil Analyses ({soilLogs.length})</h2>
            </div>
            {soilLogs.length === 0 ? (
              <p className="text-xs text-white/40">No soil analyses recorded yet.</p>
            ) : soilLogs.map((s) => (
              <div key={s.id} className="p-3 rounded-xl bg-white/5 border border-white/5 text-xs space-y-1">
                <div className="flex justify-between font-semibold text-white">
                  <span>{s.terraReport?.soil_type_raw?.replace(/_/g, " ") || s.status}</span>
                  <span className="text-emerald-accent font-mono">
                    {s.terraReport?.soil_quality_score ? `${s.terraReport.soil_quality_score}/100` : s.status}
                  </span>
                </div>
                <p className="text-white/40">{new Date(s.createdAt).toLocaleDateString("en-IN")}</p>
              </div>
            ))}
          </motion.div>

          <motion.div variants={fadeUp} className="glass-card rounded-2xl p-5 border border-white/5 space-y-3">
            <div className="flex items-center gap-2 mb-2">
              <BarChart3 className="w-4 h-4 text-harvest-gold" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-white/70">Crop Plans ({plans.length})</h2>
            </div>
            {plans.length === 0 ? (
              <p className="text-xs text-white/40">No crop plans saved yet.</p>
            ) : plans.map((p) => (
              <div key={p.id} className="p-3 rounded-xl bg-white/5 border border-white/5 text-xs space-y-1">
                <div className="flex justify-between font-semibold text-white">
                  <span>{p.landSize} ac • ₹{Number(p.budget || 0).toLocaleString("en-IN")}</span>
                  <span className="text-emerald-accent font-mono">
                    +₹{Number(p.summary?.expectedProfit || 0).toLocaleString("en-IN")}
                  </span>
                </div>
                <p className="text-white/50 truncate">
                  {(p.allocations || []).map((a: any) => `${a.name} (${a.acres}ac)`).join(", ")}
                </p>
                <p className="text-white/30">{new Date(p.createdAt).toLocaleDateString("en-IN")}</p>
              </div>
            ))}
          </motion.div>

          <motion.div variants={fadeUp} className="glass-card rounded-2xl p-5 border border-white/5 space-y-3">
            <div className="flex items-center gap-2 mb-2">
              <Truck className="w-4 h-4 text-loam-warm" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-white/70">Market Analyses ({markets.length})</h2>
            </div>
            {markets.length === 0 ? (
              <p className="text-xs text-white/40">No logistics analyses recorded yet.</p>
            ) : markets.map((m) => (
              <div key={m.id} className="p-3 rounded-xl bg-white/5 border border-white/5 text-xs space-y-1">
                <div className="flex justify-between font-semibold text-white">
                  <span>{m.cropType}</span>
                  <span className="text-emerald-accent">{m.bestMarket || "Best Mandi"}</span>
                </div>
                <p className="text-white/40">{new Date(m.createdAt).toLocaleDateString("en-IN")}</p>
              </div>
            ))}
          </motion.div>
        </div>
      )}
    </motion.div>
  );
}
