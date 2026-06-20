import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://gwxuytqlvfblfkdltgpx.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd3eHV5dHFsdmZibGZrZGx0Z3B4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE5NDM3ODcsImV4cCI6MjA5NzUxOTc4N30.efxYBkRE0U_dg5UV3idu2ZUQOf601NJp5HSR7se3j24";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ── Stores ──────────────────────────────────────────────────

export async function getStores() {
  const { data, error } = await supabase.from("stores").select("*").order("name");
  if (error) throw error;
  return data;
}

// ── Staff ────────────────────────────────────────────────────

export async function getStaffByStore(storeId) {
  const { data, error } = await supabase
    .from("staff")
    .select("*")
    .eq("store_id", storeId)
    .order("name");
  if (error) throw error;
  return data;
}

// ── Suppliers ────────────────────────────────────────────────

export async function getSupplierStatus(storeId) {
  let query = supabase
    .from("supplier_status")
    .select("*")
    .order("days_overdue", { ascending: false });

  if (storeId !== "ALL") {
    query = query.eq("store_id", storeId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function addSupplier({ storeId, name, contactPerson, phone, category, visitFrequencyDays, assignedStaffId }) {
  const { data, error } = await supabase
    .from("suppliers")
    .insert({
      store_id: storeId,
      name,
      contact_person: contactPerson,
      phone,
      category,
      visit_frequency_days: visitFrequencyDays,
      assigned_staff_id: assignedStaffId,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateSupplier(id, updates) {
  const { data, error } = await supabase
    .from("suppliers")
    .update(updates)
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

// ── Visit Logs ───────────────────────────────────────────────

export async function logVisit({ supplierId, storeId, loggedById, notes }) {
  // 1. Insert visit log
  const { error: logError } = await supabase.from("visit_logs").insert({
    supplier_id: supplierId,
    store_id: storeId,
    logged_by: loggedById,
    visit_date: new Date().toISOString().split("T")[0],
    notes,
  });
  if (logError) throw logError;

  // 2. Update supplier's last_visit_date
  const { error: updateError } = await supabase
    .from("suppliers")
    .update({ last_visit_date: new Date().toISOString().split("T")[0] })
    .eq("id", supplierId);
  if (updateError) throw updateError;
}

export async function getVisitLogs(supplierId) {
  const { data, error } = await supabase
    .from("visit_logs")
    .select("*, staff(name)")
    .eq("supplier_id", supplierId)
    .order("visit_date", { ascending: false })
    .limit(10);
  if (error) throw error;
  return data;
}
