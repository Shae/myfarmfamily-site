"use client";

import { useEffect, useState } from "react";
import { loadPlanCatalog, planTable, type PlanCatalog } from "@/lib/plan-catalog";

export function PlanTable({ initial }: { initial: PlanCatalog | null }) {
  const [catalog, setCatalog] = useState(initial);
  useEffect(() => {
    let cancel = false;
    void loadPlanCatalog(true).then((next) => {
      if (!cancel && next) setCatalog(next);
    });
    return () => {
      cancel = true;
    };
  }, []);
  const table = planTable(catalog);
  return (
    <div className="story-copy">
      <h2 className="serif text-3xl">Plans, month by month</h2>
      {table.heads.length === 0 ? <p>{table.note}</p> : null}
      {table.heads.length > 0 ? (
        <div className="overflow-x-auto">
          <table>
            <thead>
              <tr>
                <th />
                {table.heads.map((head) => (
                  <th key={head}>{head}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row) => (
                <tr key={row.label}>
                  <th>{row.label}</th>
                  {row.cells.map((cell, index) => (
                    <td key={table.heads[index]}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {table.heads.length > 0 ? <p className="text-sm text-muted">{table.note}</p> : null}
    </div>
  );
}
