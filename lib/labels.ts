export const LABELS: Record<string, string> = {
  name: "Name", employee_type: "Employee type", category: "Category", manager_id: "Manager ID",
  doj: "Date of joining", ameyo_id: "Ameyo ID", exotel_id: "Exotel ID",
};

export function summarize(changes: Record<string, any>): [string, string][] {
  const out: [string, string][] = [];
  for (const [k, v] of Object.entries(changes ?? {})) {
    if (k === "fields" && v && typeof v === "object") {
      for (const [fk, fv] of Object.entries(v)) out.push([LABELS[fk] ?? fk, String(fv) || "(cleared)"]);
    } else {
      out.push([LABELS[k] ?? k, String(v)]);
    }
  }
  return out;
}
