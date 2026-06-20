import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";

const C = {
  bg: "#0F1C2E", surface: "#162336", card: "#1C2D44",
  border: "#243652", ivory: "#F5F0E8", ivoryDim: "#B8B0A0",
  saffron: "#E8A020", red: "#D94F3D", green: "#2A7D5F",
};

export default function Login({ onLogin }) {
  const [stores, setStores] = useState([]);
  const [allStaff, setAllStaff] = useState([]);
  const [selectedStore, setSelectedStore] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function load() {
      try {
        const { data: storeData } = await supabase.from("stores").select("*").order("name");
        const { data: staffData } = await supabase.from("staff").select("*").order("name");
        setStores(storeData || []);
        setAllStaff(staffData || []);
      } catch (e) {
        setError("Could not connect to database. Check your internet connection.");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const ownerStaff = allStaff.filter(s => s.role === "owner");
  const storeStaff = selectedStore
    ? allStaff.filter(s => s.store_id === selectedStore.id)
    : [];

  return (
    <div style={{ minHeight: "100vh", background: C.bg, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />

      {/* Logo */}
      <div style={{ textAlign: "center", marginBottom: 40 }}>
        <div style={{ fontFamily: "'DM Serif Display', serif", fontSize: 36, color: C.saffron, letterSpacing: 1 }}>1947 MART</div>
        <div style={{ fontSize: 14, color: C.ivoryDim, marginTop: 4, fontFamily: "Inter, sans-serif" }}>Supplier Follow-up System</div>
      </div>

      <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: 28, width: "100%", maxWidth: 400, fontFamily: "Inter, sans-serif" }}>

        {loading && (
          <div style={{ textAlign: "center", color: C.ivoryDim, fontSize: 14, padding: 20 }}>Connecting...</div>
        )}

        {error && (
          <div style={{ background: "#2A1210", border: `1px solid ${C.red}`, borderRadius: 8, padding: 12, color: "#FF6B5A", fontSize: 13, marginBottom: 16 }}>{error}</div>
        )}

        {!loading && !error && (
          <>
            {/* Owner login */}
            {ownerStaff.length > 0 && (
              <div style={{ marginBottom: 24 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: C.ivoryDim, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 10 }}>Owner Access</div>
                {ownerStaff.map(s => (
                  <button key={s.id} onClick={() => onLogin({ ...s, storeId: "ALL", storeName: "All Stores" })}
                    style={{ width: "100%", background: `${C.saffron}15`, border: `1px solid ${C.saffron}`, borderRadius: 10, padding: "12px 16px", display: "flex", alignItems: "center", gap: 12, cursor: "pointer", marginBottom: 8 }}>
                    <div style={{ width: 36, height: 36, borderRadius: "50%", background: C.saffron, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 700, color: C.bg, flexShrink: 0 }}>{s.name[0]}</div>
                    <div style={{ textAlign: "left" }}>
                      <div style={{ fontSize: 15, fontWeight: 700, color: C.saffron }}>{s.name}</div>
                      <div style={{ fontSize: 12, color: C.ivoryDim }}>All Stores · Owner</div>
                    </div>
                  </button>
                ))}
              </div>
            )}

            <div style={{ fontSize: 11, fontWeight: 700, color: C.ivoryDim, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 10 }}>Staff Login</div>

            {/* Store selector */}
            {!selectedStore ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {stores.map(store => (
                  <button key={store.id} onClick={() => setSelectedStore(store)}
                    style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 10, padding: "14px 16px", color: C.ivory, fontSize: 15, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span>{store.name}</span>
                    <span style={{ color: C.ivoryDim, fontSize: 20 }}>›</span>
                  </button>
                ))}
              </div>
            ) : (
              <>
                <button onClick={() => setSelectedStore(null)}
                  style={{ background: "transparent", border: "none", color: C.saffron, fontSize: 13, cursor: "pointer", marginBottom: 12, padding: 0, display: "flex", alignItems: "center", gap: 4 }}>
                  ← {selectedStore.name}
                </button>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {storeStaff.map(s => (
                    <button key={s.id} onClick={() => onLogin({ ...s, storeId: selectedStore.id, storeName: selectedStore.name })}
                      style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 10, padding: "12px 16px", display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}>
                      <div style={{ width: 34, height: 34, borderRadius: "50%", background: C.border, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 700, color: C.ivory, flexShrink: 0 }}>{s.name[0]}</div>
                      <div style={{ textAlign: "left" }}>
                        <div style={{ fontSize: 14, fontWeight: 600, color: C.ivory }}>{s.name}</div>
                        <div style={{ fontSize: 12, color: C.ivoryDim }}>{selectedStore.name}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>

      <div style={{ marginTop: 20, fontSize: 12, color: C.ivoryDim, fontFamily: "Inter, sans-serif" }}>
        Tap your name to log in
      </div>
    </div>
  );
}
