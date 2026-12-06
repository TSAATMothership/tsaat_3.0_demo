import { Children, Fragment, cloneElement, isValidElement, type ReactNode } from "react";

type TableRowProps = { children?: ReactNode; role?: string };
type TableCellProps = TableRowProps & { colSpan?: number };

/** Keep the column labels with each cell when a table reflows into records. */
export function fitTableRow(row: ReactNode, columns: readonly { label: string }[]): ReactNode {
  if (!isValidElement<TableRowProps>(row)) return row;
  if (row.type === Fragment) {
    return cloneElement(row, {}, Children.map(row.props.children, child => fitTableRow(child, columns)));
  }
  if (row.type !== "tr") return row;

  let columnIndex = 0;
  return cloneElement(row, { role: "row" }, Children.map(row.props.children, cell => {
    if (!isValidElement<TableCellProps>(cell) || (cell.type !== "td" && cell.type !== "th")) return cell;
    const span = cell.props.colSpan ?? 1;
    const label = columns[columnIndex]?.label;
    columnIndex += span;
    return cloneElement(cell, { role: cell.type === "th" ? "rowheader" : "cell" },
      span === 1 && label ? <><span className="endpoint-record-label" aria-hidden="true">{label}</span>{cell.props.children}</> : cell.props.children);
  }));
}
