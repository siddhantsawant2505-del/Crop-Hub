import { useState } from "react";
import { motion } from "framer-motion";
import { Settings as SettingsIcon, MapPin, Save, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { useAuth, getApiError } from "@/context/AuthContext";
import { authApi } from "@/lib/api";

const fadeUp = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { duration: 0.45 } } };

export default function Settings() {
  const { user, refreshUser } = useAuth();

  const [name, setName] = useState(user?.name || "");
  const [landSize, setLandSize] = useState(user?.landSize ? String(user.landSize) : "");
  const [budget, setBudget] = useState("");
  const [address, setAddress] = useState(user?.farmLocation?.address || "");
  const [lat, setLat] = useState<string>(
    user?.farmLocation?.coordinates?.[1] ? String(user.farmLocation.coordinates[1]) : ""
  );
  const [lon, setLon] = useState<string>(
    user?.farmLocation?.coordinates?.[0] ? String(user.farmLocation.coordinates[0]) : ""
  );

  const [saving, setSaving] = useState(false);
  const [locLoading, setLocLoading] = useState(false);
  const [status, setStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const detectGps = () => {
    if (!("geolocation" in navigator)) {
      setStatus({ type: "err", msg: "Geolocation is not supported by your browser." });
      return;
    }
    setLocLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLon(pos.coords.longitude.toFixed(6));
        setLocLoading(false);
      },
      () => {
        setLocLoading(false);
        setStatus({ type: "err", msg: "Could not detect GPS location." });
      }
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      const payload: Record<string, unknown> = { name };
      if (landSize !== "") payload.landSize = Number(landSize);
      if (budget !== "") payload.budget = Number(budget);
      if (lat !== "" && lon !== "") {
        payload.farmLocation = {
          type: "Point",
          coordinates: [Number(lon), Number(lat)],
          address,
        };
      } else if (address) {
        payload.farmLocation = {
          type: "Point",
          coordinates: user?.farmLocation?.coordinates || [0, 0],
          address,
        };
      }

      await authApi.updateProfile(payload);
      await refreshUser();
      setBudget("");
      setStatus({ type: "ok", msg: "Profile and farm settings updated." });
    } catch (err) {
      setStatus({ type: "err", msg: getApiError(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.08 } } }} className="space-y-6 max-w-2xl">
      <motion.div variants={fadeUp}>
        <div className="flex items-center gap-3 mb-1">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{ background: "rgba(0,232,122,0.1)", border: "1px solid rgba(0,232,122,0.2)" }}>
            <SettingsIcon className="w-4 h-4 text-emerald-accent" />
          </div>
          <h1 className="text-3xl font-outfit font-black" style={{ color: "rgb(var(--on-surface))" }}>Farm & Profile Settings</h1>
        </div>
        <p className="text-sm ml-11" style={{ color: "rgba(186,203,186,0.6)" }}>
          Configure your farm profile, default location for weather & mandis, and encrypted budget.
        </p>
      </motion.div>

      <motion.form variants={fadeUp} onSubmit={handleSave} className="glass-card rounded-2xl p-6 space-y-5 border border-white/5">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-widest mb-2 text-white/50">Full Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            className="w-full h-11 rounded-xl px-4 bg-black/20 border border-white/10 text-white outline-none focus:border-emerald-accent/50"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-widest mb-2 text-white/50">Land Size (Acres)</label>
            <input
              type="number"
              min="0"
              step="0.1"
              value={landSize}
              onChange={(e) => setLandSize(e.target.value)}
              placeholder="e.g. 10"
              className="w-full h-11 rounded-xl px-4 bg-black/20 border border-white/10 text-white font-mono outline-none focus:border-emerald-accent/50"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-widest mb-2 text-white/50">Update Budget (INR)</label>
            <input
              type="number"
              min="0"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              placeholder="Leave blank to keep current"
              className="w-full h-11 rounded-xl px-4 bg-black/20 border border-white/10 text-white font-mono outline-none focus:border-emerald-accent/50"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-widest mb-2 text-white/50">Farm Address / District</label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="e.g. Pune, Maharashtra"
            className="w-full h-11 rounded-xl px-4 bg-black/20 border border-white/10 text-white outline-none focus:border-emerald-accent/50"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-widest mb-2 text-white/50">Latitude</label>
            <input
              type="text"
              value={lat}
              onChange={(e) => setLat(e.target.value)}
              placeholder="18.5204"
              className="w-full h-11 rounded-xl px-4 bg-black/20 border border-white/10 text-white font-mono text-sm outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-widest mb-2 text-white/50">Longitude</label>
            <input
              type="text"
              value={lon}
              onChange={(e) => setLon(e.target.value)}
              placeholder="73.8567"
              className="w-full h-11 rounded-xl px-4 bg-black/20 border border-white/10 text-white font-mono text-sm outline-none"
            />
          </div>
          <button
            type="button"
            onClick={detectGps}
            disabled={locLoading}
            className="h-11 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-sm font-semibold text-white flex items-center justify-center gap-2 transition"
          >
            {locLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <MapPin className="w-4 h-4 text-emerald-accent" />}
            Detect GPS
          </button>
        </div>

        {status && (
          <div className={`p-3 rounded-xl text-sm flex items-center gap-2 border ${
            status.type === "ok"
              ? "bg-emerald-accent/10 border-emerald-accent/30 text-emerald-accent"
              : "bg-red-500/10 border-red-500/30 text-red-400"
          }`}>
            {status.type === "ok" ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{status.msg}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="btn-primary px-6 py-3 rounded-xl font-bold text-sm flex items-center gap-2 disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save Settings
        </button>
      </motion.form>
    </motion.div>
  );
}
