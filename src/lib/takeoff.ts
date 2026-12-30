/** Parse a takeoff CSV (item, description, unit, quantity, unit_cost). */

export type TakeoffLine = {
  item: string;
  description: string;
  unit: string;
  quantity: number;
  unitCost: number;
};

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (ch === "," && !quoted) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseTakeoffCsv(text: string): TakeoffLine[] {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 2) throw new Error("The takeoff needs a header row and at least one line.");
  const header = splitCsvLine(lines[0]).map((cell) => cell.toLowerCase().replace(/\s+/g, "_"));
  const idx = (name: string) => header.indexOf(name);
  const itemAt = idx("item");
  const descAt = idx("description");
  const unitAt = idx("unit");
  const qtyAt = idx("quantity");
  const costAt = idx("unit_cost") >= 0 ? idx("unit_cost") : idx("unitcost");
  if (itemAt < 0 || descAt < 0 || qtyAt < 0) {
    throw new Error("The takeoff needs item, description, and quantity columns.");
  }
  const rows: TakeoffLine[] = [];
  for (const line of lines.slice(1)) {
    const cells = splitCsvLine(line);
    const item = cells[itemAt] ?? "";
    const description = cells[descAt] ?? "";
    const quantity = Number(cells[qtyAt] ?? "");
    const unitCost = costAt >= 0 ? Number(cells[costAt] ?? "0") : 0;
    if (!item || !description) throw new Error("Each takeoff line needs an item and a description.");
    if (!Number.isFinite(quantity) || quantity < 0) throw new Error("Each takeoff line needs a quantity.");
    rows.push({
      item,
      description,
      unit: unitAt >= 0 ? (cells[unitAt] ?? "") : "",
      quantity,
      unitCost: Number.isFinite(unitCost) ? unitCost : 0,
    });
  }
  if (rows.length === 0) throw new Error("The takeoff has no lines.");
  return rows;
}
