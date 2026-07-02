import { Download, FileSpreadsheet, FileText, Printer, FileType2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  exportCSV,
  exportExcel,
  exportPDF,
  printPage,
  type ExportColumn,
} from "@/lib/export-utils";

interface ExportMenuProps<T> {
  name: string;
  columns: ExportColumn<T>[];
  rows: T[];
  disabled?: boolean;
}

export function ExportMenu<T>({ name, columns, rows, disabled }: ExportMenuProps<T>) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-input bg-background px-2.5 text-xs font-medium text-foreground transition hover:-translate-y-[1px] hover:border-primary/60 hover:bg-primary/5 hover:shadow-soft disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5" /> Export
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuLabel className="text-[11px]">Format Ekspor</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => exportExcel(name, columns, rows)}>
          <FileSpreadsheet className="mr-2 h-4 w-4 text-success" /> Excel (.xls)
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => exportCSV(name, columns, rows)}>
          <FileText className="mr-2 h-4 w-4 text-primary" /> CSV
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => printPage()}>
          <Printer className="mr-2 h-4 w-4" /> Print
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => exportPDF()}>
          <FileType2 className="mr-2 h-4 w-4 text-destructive" /> PDF
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}