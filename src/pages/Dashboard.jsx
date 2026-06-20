import { useState, useEffect, useCallback } from "react";
import { getSupplierStatus, getStaffByStore, logVisit, addSupplier, getStores } from "../lib/supabase";

const C = {
  bg: "#0F1C2E", surface: "#162336", card: "#1C2D44",
  border: "#243652", ivory: "#F5F0E8", ivoryDim: "#B8B0A0",
  saffron: "#E8A020", saffronLight: "#FFC84A",
  red: "#D94F3D", redLight: "#FF6B5A",
  green: "#2A7D5F", greenLight: "#3DAF84",
  blue: "#4A6FA5", blueLight: "#6B9FD4",
};

const CATEGORIES = ["Grocery", "FMCG", "Fresh", "Household", "Plastics", "General"];

const STATUS_CONFIG = {
  "Overdue":       { color: C.redLight,   bg: "#2A1210", priority: 0 },
  "Never Visited": { color: C.red,        bg: "#2A1210", priority: 1 },
  "Due Today":     { color: C.saffron,    bg: "#241A08", priority: 2 },
  "Due Soon":      { color: C.blueLight,  bg: "#0F1C34", priority: 3 },
  "On Track":      { color: C.greenLight, bg: "#0A2018", priority: 4 },
};

function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG["On Track"];
  return (
    <span style={{ background: cfg.bg, border: `1px solid ${cfg.color}`, color: cfg.color, borderRadius: 6, padding: "3px 9px", fontSize: 11, fontWeight: 700, whiteSpace: "nowrap" }}>
      {status}
    </span>
  );
}

export default function Dashboard({ user, onLogout }) {
  const [suppliers, setSuppliers] = useState([]);
  const [staff, setStaff] = useState([]);
  const [stores, setStores] = useState([]);
  const [activeStore, setActiveStore] = useState(user.storeId);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [activeStatus, setActiveStatus] = useState("All");
  const [sortBy, setSortBy] = useState("priority");
  const [logModal, setLogModal] = useState(null);
  const [logNote, setLogNote] = useState("");
  const [logLoading, setLogLoading] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [newS, setNewS] = useState({ name: "", contactPerson: "", phone: "", category: "Grocery", visitFrequencyDays: 7, assignedStaffId: "" });
  const [addLoading, setAddLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [supplierData, storeData] = await Promise.all([
        getSupplierStatus(activeStore),
        getStores(),
      ]);
      setSuppliers(supplierData || []);
      setStores(storeData || []);

      // Load staff for current store (or first store for owner)
      const storeForStaff = activeStore === "ALL" ? storeData[0]?.id : activeStore;
      if (storeForStaff) {
        const staffData = await getStaffByStore(storeForStaff);
        setStaff(staffData || []);
      }
    } catch (e) {
      showToast("Failed to load data: " + e.message, "error");
    } finally {
      setLoading(false);
    }
  }, [activeStore]);

  useEffect(() => { loadData(); }, [loadData]);

  // Load staff for selected store when adding
  useEffect(() => {
    if (showAdd && activeStore !== "ALL") {
      getStaffByStore(activeStore).then(s => setStaff(s || []));
    }
  }, [showAdd, activeStore]);

  const filtered = suppliers
    .filter(s => activeCategory === "All" || s.category === activeCategory)
    .filter(s => activeStatus === "All" || s.status === activeStatus)
    .filter(s => !search || s.name?.toLowerCase().includes(search.toLowerCase()) || s.contact_person?.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      if (sortBy === "priority") return (STATUS_CONFIG[a.status]?.priority ?? 5) - (STATUS_CONFIG[b.status]?.priority ?? 5);
      if (sortBy === "name") return a.name.localeCompare(b.name);
      if (sortBy === "category") return a.category.localeCompare(b.category);
      return 0;
    });

  const stats = {
    overdue: suppliers.filter(s => s.status === "Overdue" || s.status === "Never Visited").length,
    dueToday: suppliers.filter(s => s.status === "Due Today").length,
    dueSoon: suppliers.filter(s => s.status === "Due Soon").length,
    onTrack: suppliers.filter(s => s.status === "On Track").length,
    total: suppliers.length,
  };

  async function handleLogVisit() {
    if (!logModal) return;
    setLogLoading(true);
    try {
      await logVisit({
        supplierId: logModal.id,
        storeId: logModal.store_id,
        loggedById: user.role === "owner" ? null : user.id,
        notes: logNote,
      });
      showToast(`✓ Visit logged for ${logModal.name}`);
      setLogModal(null);
      setLogNote("");
      await loadData();
    } catch (e) {
      showToast("Failed to log visit: " + e.message, "error");
    } finally {
      setLogLoading(false);
    }
  }

  async function handleAddSupplier() {
    if (!newS.name) return;
    setAddLoading(true);
    try {
      const storeId = activeStore === "ALL" ? stores[0]?.id : activeStore;
      await addSupplier({ ...newS, storeId, visitFrequencyDays: Number(newS.visitFrequencyDays) });
      showToast(`✓ ${newS.name} added successfully`);
      setShowAdd(false);
      setNewS({ name: "", contactPerson: "", phone: "", category: "Grocery", visitFrequencyDays: 7, assignedStaffId: "" });
      await loadData();
    } catch (e) {
      showToast("Failed to add supplier: " + e.message, "error");
    } finally {
      setAddLoading(false);
    }
  }

  const isOwner = user.role === "owner";
  const currentStoreName = isOwner
    ? (activeStore === "ALL" ? "All Stores" : stores.find(s => s.id === activeStore)?.name || "")
    : user.storeName;

  return (
    <div style={{ minHeight: "100vh", background: C.bg, fontFamily: "Inter, sans-serif", color: C.ivory }}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />

      {/* Toast */}
      {toast && (
        <div style={{ position: "fixed", top: 16, left: "50%", transform: "translateX(-50%)", background: toast.type === "error" ? "#2A1210" : "#0A2018", border: `1px solid ${toast.type === "error" ? C.redLight : C.greenLight}`, borderRadius: 10, padding: "10px 20px", color: toast.type === "error" ? C.redLight : C.greenLight, fontSize: 13, fontWeight: 600, zIndex: 999, whiteSpace: "nowrap" }}>
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div style={{ background: C.surface, borderBottom: `1px solid ${C.border}`, padding: "12px 16px", position: "sticky", top: 0, zIndex: 10 }}>
        <div style={{ maxWidth: 1100, margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontFamily: "'DM Serif Display', serif", fontSize: 20, color: C.saffron }}>1947 MART</div>
            <div style={{ fontSize: 11, color: C.ivoryDim, marginTop: 1 }}>{currentStoreName} · {user.name}</div>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button onClick={() => setShowAdd(true)} style={{ background: C.saffron, color: C.bg, border: "none", borderRadius: 8, padding: "7px 14px", fontWeight: 700, fontSize: 13, cursor: "pointer" }}>
              + Add Supplier
            </button>
            <button onClick={onLogout} style={{ background: "transparent", color: C.ivoryDim, border: `1px solid ${C.border}`, borderRadius: 8, padding: "7px 12px", fontSize: 12, cursor: "pointer" }}>
              Logout
            </button>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "16px 16px 60px" }}>

        {/* Owner store switcher */}
        {isOwner && (
          <div style={{ display: "flex", gap: 8, marginBottom: 16, overflowX: "auto" }}>
            <button onClick={() => setActiveStore("ALL")} style={{ background: activeStore === "ALL" ? C.saffron : C.card, color: activeStore === "ALL" ? C.bg : C.ivoryDim, border: `1px solid ${activeStore === "ALL" ? C.saffron : C.border}`, borderRadius: 8, padding: "6px 14px", fontSize: 13, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}>All Stores</button>
            {stores.map(store => (
              <button key={store.id} onClick={() => setActiveStore(store.id)} style={{ background: activeStore === store.id ? C.saffron : C.card, color: activeStore === store.id ? C.bg : C.ivoryDim, border: `1px solid ${activeStore === store.id ? C.saffron : C.border}`, borderRadius: 8, padding: "6px 14px", fontSize: 13, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}>{store.name}</button>
            ))}
          </div>
        )}

        {/* Stats */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, marginBottom: 16 }}>
          {[
            { label: "Overdue", value: stats.overdue, color: C.redLight, bg: "#2A1210", status: "Overdue" },
            { label: "Due Today", value: stats.dueToday, color: C.saffron, bg: "#241A08", status: "Due Today" },
            { label: "Due Soon", value: stats.dueSoon, color: C.blueLight, bg: "#0F1C34", status: "Due Soon" },
            { label: "On Track", value: stats.onTrack, color: C.greenLight, bg: "#0A2018", status: "On Track" },
          ].map(stat => (
            <button key={stat.label} onClick={() => setActiveStatus(activeStatus === stat.status ? "All" : stat.status)}
              style={{ background: activeStatus === stat.status ? stat.bg : C.card, border: `1px solid ${activeStatus === stat.status ? stat.color : C.border}`, borderRadius: 12, padding: "12px 10px", cursor: "pointer", textAlign: "left" }}>
              <div style={{ fontSize: 26, fontWeight: 700, color: stat.color, fontFamily: "'DM Serif Display', serif", lineHeight: 1 }}>
                {loading ? "—" : stat.value}
              </div>
              <div style={{ fontSize: 11, color: C.ivoryDim, marginTop: 3, fontWeight: 500 }}>{stat.label}</div>
            </button>
          ))}
        </div>

        {/* Alert banner */}
        {!loading && stats.overdue > 0 && (
          <div style={{ background: "#2A1210", border: `1px solid ${C.red}`, borderRadius: 10, padding: "10px 14px", marginBottom: 14, fontSize: 13, color: C.redLight, fontWeight: 600 }}>
            ⚠️ {stats.overdue} supplier{stats.overdue !== 1 ? "s" : ""} overdue — immediate follow-up needed
          </div>
        )}

        {/* Filters */}
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 12, marginBottom: 12 }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10, alignItems: "center" }}>
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search supplier…"
              style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, padding: "7px 12px", color: C.ivory, fontSize: 13, flex: "1 1 160px", minWidth: 140, outline: "none" }} />
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {["All", ...CATEGORIES].map(cat => (
                <button key={cat} onClick={() => setActiveCategory(cat)}
                  style={{ background: activeCategory === cat ? C.saffron : C.surface, color: activeCategory === cat ? C.bg : C.ivoryDim, border: `1px solid ${activeCategory === cat ? C.saffron : C.border}`, borderRadius: 20, padding: "3px 10px", fontSize: 11, fontWeight: 600, cursor: "pointer" }}>
                  {cat}
                </button>
              ))}
            </div>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            <span style={{ fontSize: 11, color: C.ivoryDim }}>Sort:</span>
            {["priority", "name", "category"].map(s => (
              <button key={s} onClick={() => setSortBy(s)} style={{ background: sortBy === s ? C.border : "transparent", border: `1px solid ${sortBy === s ? C.blueLight : C.border}`, borderRadius: 6, padding: "3px 9px", color: sortBy === s ? C.blueLight : C.ivoryDim, fontSize: 11, cursor: "pointer", textTransform: "capitalize" }}>{s}</button>
            ))}
            <span style={{ marginLeft: "auto", fontSize: 11, color: C.ivoryDim }}>{filtered.length} of {stats.total} suppliers</span>
          </div>
        </div>

        {/* Supplier List */}
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {loading && (
            <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 40, textAlign: "center", color: C.ivoryDim, fontSize: 14 }}>
              Loading suppliers…
            </div>
          )}

          {!loading && filtered.length === 0 && (
            <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 12, padding: 40, textAlign: "center", color: C.ivoryDim, fontSize: 14 }}>
              No suppliers match your filters
            </div>
          )}

          {!loading && filtered.map(s => {
            const cfg = STATUS_CONFIG[s.status] || STATUS_CONFIG["On Track"];
            return (
              <div key={s.id} style={{ background: C.card, border: `1px solid ${cfg.priority <= 1 ? cfg.color + "44" : C.border}`, borderRadius: 12, padding: "12px 14px" }}>
                {/* Mobile-first layout */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <span style={{ fontWeight: 700, fontSize: 14, color: C.ivory }}>{s.name}</span>
                      <StatusBadge status={s.status} />
                      {isOwner && s.store_code && (
                        <span style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 5, padding: "1px 7px", fontSize: 10, color: C.saffron, fontWeight: 700 }}>{s.store_code}</span>
                      )}
                    </div>
                    <div style={{ fontSize: 12, color: C.ivoryDim, marginTop: 4, display: "flex", gap: 12, flexWrap: "wrap" }}>
                      {s.contact_person && <span>👤 {s.contact_person}</span>}
                      <span>📦 {s.category}</span>
                      <span>🔄 Every {s.visit_frequency_days}d</span>
                      {s.assigned_staff_name && <span>👷 {s.assigned_staff_name}</span>}
                      {s.last_visit_date
                        ? <span>Last: {new Date(s.last_visit_date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
                        : <span style={{ color: C.redLight }}>Never visited</span>
                      }
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                    <button onClick={() => { setLogModal(s); setLogNote(""); }}
                      style={{ background: C.greenLight, color: C.bg, border: "none", borderRadius: 7, padding: "7px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                      ✓ Log
                    </button>
                    {s.phone && (
                      <a href={`https://wa.me/91${s.phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer"
                        style={{ background: "#25D366", color: "#fff", border: "none", borderRadius: 7, padding: "7px 11px", fontSize: 12, fontWeight: 700, cursor: "pointer", textDecoration: "none", display: "flex", alignItems: "center" }}>
                        WA
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Urgency Panels */}
        {!loading && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 14, marginTop: 20 }}>
            <div style={{ background: "#1A1010", border: `1px solid ${C.red}22`, borderRadius: 12, padding: 14 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: C.redLight, marginBottom: 10 }}>🔴 Immediate Action Required</div>
              {suppliers.filter(s => s.status === "Overdue" || s.status === "Never Visited").length === 0
                ? <div style={{ fontSize: 13, color: C.greenLight }}>✓ No overdue suppliers</div>
                : suppliers.filter(s => s.status === "Overdue" || s.status === "Never Visited").map(s => (
                  <div key={s.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 0", borderBottom: `1px solid ${C.border}33` }}>
                    <div>
                      <div style={{ fontSize: 13, color: C.ivory, fontWeight: 600 }}>{s.name}</div>
                      <div style={{ fontSize: 11, color: C.ivoryDim }}>{s.category} {isOwner && s.store_code ? `· ${s.store_code}` : ""} {s.assigned_staff_name ? `· ${s.assigned_staff_name}` : ""}</div>
                    </div>
                    <button onClick={() => { setLogModal(s); setLogNote(""); }}
                      style={{ background: C.redLight, color: C.bg, border: "none", borderRadius: 6, padding: "5px 10px", fontSize: 11, fontWeight: 700, cursor: "pointer", flexShrink: 0 }}>
                      Follow Up
                    </button>
                  </div>
                ))
              }
            </div>

            <div style={{ background: "#18140A", border: `1px solid ${C.saffron}22`, borderRadius: 12, padding: 14 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: C.saffron, marginBottom: 10 }}>🟡 Due for Visit Today</div>
              {suppliers.filter(s => s.status === "Due Today").length === 0
                ? <div style={{ fontSize: 13, color: C.ivoryDim }}>No suppliers due today</div>
                : suppliers.filter(s => s.status === "Due Today").map(s => (
                  <div key={s.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 0", borderBottom: `1px solid ${C.border}33` }}>
                    <div>
                      <div style={{ fontSize: 13, color: C.ivory, fontWeight: 600 }}>{s.name}</div>
                      <div style={{ fontSize: 11, color: C.ivoryDim }}>{s.category} {isOwner && s.store_code ? `· ${s.store_code}` : ""}</div>
                    </div>
                    <button onClick={() => { setLogModal(s); setLogNote(""); }}
                      style={{ background: C.saffron, color: C.bg, border: "none", borderRadius: 6, padding: "5px 10px", fontSize: 11, fontWeight: 700, cursor: "pointer", flexShrink: 0 }}>
                      Log Visit
                    </button>
                  </div>
                ))
              }
            </div>
          </div>
        )}
      </div>

      {/* Log Visit Modal */}
      {logModal && (
        <div style={{ position: "fixed", inset: 0, background: "#000B", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 100, padding: "0 0 env(safe-area-inset-bottom)" }}
          onClick={() => setLogModal(null)}>
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: "16px 16px 0 0", padding: 24, width: "100%", maxWidth: 500 }} onClick={e => e.stopPropagation()}>
            <div style={{ fontFamily: "'DM Serif Display', serif", fontSize: 20, color: C.saffron, marginBottom: 4 }}>Log Supplier Visit</div>
            <div style={{ fontSize: 14, color: C.ivoryDim, marginBottom: 18 }}>{logModal.name}</div>
            <div style={{ fontSize: 11, color: C.ivoryDim, marginBottom: 6, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5 }}>Notes (optional)</div>
            <textarea value={logNote} onChange={e => setLogNote(e.target.value)}
              placeholder="Items ordered? What was discussed? Next visit expected?"
              style={{ width: "100%", background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, padding: 10, color: C.ivory, fontSize: 13, resize: "vertical", minHeight: 80, outline: "none", boxSizing: "border-box" }} />
            <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
              <button onClick={handleLogVisit} disabled={logLoading}
                style={{ flex: 1, background: logLoading ? C.border : C.greenLight, color: C.bg, border: "none", borderRadius: 8, padding: "12px", fontSize: 14, fontWeight: 700, cursor: logLoading ? "not-allowed" : "pointer" }}>
                {logLoading ? "Saving…" : "✓ Confirm Visit Logged"}
              </button>
              <button onClick={() => setLogModal(null)}
                style={{ background: C.surface, color: C.ivoryDim, border: `1px solid ${C.border}`, borderRadius: 8, padding: "12px 16px", fontSize: 14, cursor: "pointer" }}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Supplier Modal */}
      {showAdd && (
        <div style={{ position: "fixed", inset: 0, background: "#000B", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 100 }} onClick={() => setShowAdd(false)}>
          <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: "16px 16px 0 0", padding: 24, width: "100%", maxWidth: 500, maxHeight: "90vh", overflowY: "auto" }} onClick={e => e.stopPropagation()}>
            <div style={{ fontFamily: "'DM Serif Display', serif", fontSize: 20, color: C.saffron, marginBottom: 20 }}>Add New Supplier</div>

            {isOwner && (
              <div style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 11, color: C.ivoryDim, marginBottom: 4, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5 }}>Store</div>
                <select value={activeStore === "ALL" ? (stores[0]?.id || "") : activeStore}
                  onChange={e => setActiveStore(e.target.value)}
                  style={{ width: "100%", background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, padding: "8px 12px", color: C.ivory, fontSize: 13, outline: "none" }}>
                  {stores.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
            )}

            {[
              { label: "Supplier Name *", key: "name", placeholder: "e.g. Lakshmi Traders" },
              { label: "Contact Person", key: "contactPerson", placeholder: "e.g. Ravi Kumar" },
              { label: "Phone / WhatsApp", key: "phone", placeholder: "e.g. 9840012345" },
            ].map(f => (
              <div key={f.key} style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 11, color: C.ivoryDim, marginBottom: 4, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5 }}>{f.label}</div>
                <input value={newS[f.key]} onChange={e => setNewS(p => ({ ...p, [f.key]: e.target.value }))} placeholder={f.placeholder}
                  style={{ width: "100%", background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, padding: "8px 12px", color: C.ivory, fontSize: 13, outline: "none", boxSizing: "border-box" }} />
              </div>
            ))}

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 14 }}>
              <div>
                <div style={{ fontSize: 11, color: C.ivoryDim, marginBottom: 4, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5 }}>Category</div>
                <select value={newS.category} onChange={e => setNewS(p => ({ ...p, category: e.target.value }))}
                  style={{ width: "100%", background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, padding: "8px 12px", color: C.ivory, fontSize: 13, outline: "none" }}>
                  {CATEGORIES.map(c => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <div style={{ fontSize: 11, color: C.ivoryDim, marginBottom: 4, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5 }}>Visit Every (days)</div>
                <input type="number" min={1} value={newS.visitFrequencyDays} onChange={e => setNewS(p => ({ ...p, visitFrequencyDays: e.target.value }))}
                  style={{ width: "100%", background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, padding: "8px 12px", color: C.ivory, fontSize: 13, outline: "none", boxSizing: "border-box" }} />
              </div>
            </div>

            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 11, color: C.ivoryDim, marginBottom: 4, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5 }}>Assigned Staff</div>
              <select value={newS.assignedStaffId} onChange={e => setNewS(p => ({ ...p, assignedStaffId: e.target.value }))}
                style={{ width: "100%", background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, padding: "8px 12px", color: C.ivory, fontSize: 13, outline: "none" }}>
                <option value="">— Unassigned —</option>
                {staff.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>

            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={handleAddSupplier} disabled={!newS.name || addLoading}
                style={{ flex: 1, background: newS.name && !addLoading ? C.saffron : C.border, color: C.bg, border: "none", borderRadius: 8, padding: "12px", fontSize: 14, fontWeight: 700, cursor: newS.name ? "pointer" : "not-allowed" }}>
                {addLoading ? "Adding…" : "Add Supplier"}
              </button>
              <button onClick={() => setShowAdd(false)}
                style={{ background: C.surface, color: C.ivoryDim, border: `1px solid ${C.border}`, borderRadius: 8, padding: "12px 16px", fontSize: 14, cursor: "pointer" }}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
