"use client";

import { FindingsDataTable } from "@/components/findings-data-table";
import { PersonaPopupButton } from "@/components/persona-popup-button";
import type { ExplorerColumn } from "@/lib/explorer-table";
import type { RiskProfileKind, RiskProfileRow } from "@/lib/risk-profile";
import styles from "./risk-scope-tables.module.css";

const columns: ExplorerColumn<RiskProfileRow>[] = [
  { key: "name", label: "Name", value: row => row.name },
  { key: "securityDomain", label: "Security Domain", value: row => row.securityDomain },
  { key: "criticality", label: "Criticality", value: row => row.criticality || "Not recorded" },
  { key: "ciCount", label: "CIs in scope", value: row => row.ciCount },
  { key: "openFindings", label: "Open findings", value: row => row.openFindings },
  { key: "details", label: "Details", value: () => "" }
];

const number = (value: number) => value.toLocaleString("en-AU");
const searchText = (row: RiskProfileRow) => row.id;

export function RiskScopeTables({ networks, systems, onOpen }: {
  networks: RiskProfileRow[];
  systems: RiskProfileRow[];
  onOpen: (kind: RiskProfileKind, id: string, trigger: HTMLButtonElement) => void;
}) {
  const tables = [
    { kind: "network", title: "Networks in scope", rows: networks, popup: "network-details", action: "Network details", empty: "No managed networks match the selected scope and snapshot." },
    { kind: "system", title: "ICT systems in scope", rows: systems, popup: "ict-system-details", action: "ICT system details", empty: "No ICT systems match the selected scope and snapshot." }
  ] as const;
  return <div className={styles.tables}>
    {tables.map(({ kind, title, rows, popup, action, empty }) => (
      <FindingsDataTable key={kind} title={title} className={styles.table} rows={rows} columns={columns}
        columnFilters={false} defaultPageSize={10} pageSizeOptions={[10, 25, 50]} searchText={searchText} emptyMessage={empty}
        renderRow={row => <tr key={row.id}>
          <td className="endpoint-name"><strong>{row.name}</strong><small>{row.id}</small></td>
          <td>{row.securityDomain}</td>
          <td>{row.criticality || "Not recorded"}</td>
          <td>{number(row.ciCount)}</td>
          <td>{number(row.openFindings)}</td>
          <td>
            <PersonaPopupButton popup={popup} type="button" className={`endpoint-export ${styles.details}`}
              aria-haspopup="dialog" aria-label={`${action} for ${row.name}`}
              onClick={event => onOpen(kind, row.id, event.currentTarget)}>{action}</PersonaPopupButton>
          </td>
        </tr>} />
    ))}
  </div>;
}
