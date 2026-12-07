"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RotateCcw,
  Search,
} from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { cisternsApi } from "@/api/cisterns";
import { api } from "@/lib/api";
import type { RailwayCisternDetailDTO, RailwayCisternFilterSortDTO } from "@/types/cisterns";

type RegistrationFilters = {
  number: string;
  lastDateFrom: string;
  lastDateTo: string;
  nextDateFrom: string;
  nextDateTo: string;
};

const EMPTY_FILTERS: RegistrationFilters = {
  number: "",
  lastDateFrom: "",
  lastDateTo: "",
  nextDateFrom: "",
  nextDateTo: "",
};

const EXPORT_COLUMNS = [
  { key: "number", label: "№ вагона", type: "string" as const },
  { key: "model", label: "Модель", type: "string" as const },
  { key: "owner", label: "Собственник", type: "string" as const },
  { key: "registrationNumber", label: "Регистрационный номер", type: "string" as const },
  { key: "reRegistrationDate", label: "Дата последней перерегистрации", type: "date" as const },
  { key: "reRegistrationNextDate", label: "Дата следующей перерегистрации", type: "date" as const },
];

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return match ? `${match[3]}.${match[2]}.${match[1]}` : value;
}

function getExportRow(cistern: RailwayCisternDetailDTO) {
  return {
    number: cistern.number || "—",
    model: cistern.model?.name || "—",
    owner: cistern.owner?.name || "—",
    registrationNumber: cistern.registrationNumber || "—",
    reRegistrationDate: formatDate(cistern.reRegistrationDate),
    reRegistrationNextDate: formatDate(cistern.reRegistrationNextDate),
  };
}

export default function ReRegistrationsPage() {
  const [draftFilters, setDraftFilters] = useState<RegistrationFilters>(EMPTY_FILTERS);
  const [filters, setFilters] = useState<RegistrationFilters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [exportingType, setExportingType] = useState<"pdf" | "doc" | "xls" | null>(null);

  const filterRequest = useMemo<RailwayCisternFilterSortDTO>(() => {
    const criteria: NonNullable<RailwayCisternFilterSortDTO["filters"]> = {};
    criteria.hasAnyReRegistrationDate = true;
    const numberPrefix = filters.number.trim();
    if (numberPrefix) criteria.numberPrefix = numberPrefix;
    if (filters.lastDateFrom || filters.lastDateTo) {
      criteria.reRegistrationDate = {
        from: filters.lastDateFrom || undefined,
        to: filters.lastDateTo || undefined,
      };
    }
    if (filters.nextDateFrom || filters.nextDateTo) {
      criteria.reRegistrationNextDate = {
        from: filters.nextDateFrom || undefined,
        to: filters.nextDateTo || undefined,
      };
    }

    return {
      filters: criteria,
      sortFields: [
        { fieldName: "ReRegistrationNextDate", descending: false },
        { fieldName: "ReRegistrationDate", descending: true },
      ],
      page,
      pageSize,
    };
  }, [filters, page, pageSize]);

  const {
    data,
    isLoading,
    isFetching,
    error,
  } = useQuery({
    queryKey: ["cisterns", "re-registrations", filterRequest],
    queryFn: () => cisternsApi.filterDetailsWithPagination(filterRequest),
  });

  const cisterns = data?.railwayCisterns ?? [];
  const totalCount = data?.totalCount ?? 0;
  const totalPages = data?.totalPages ?? 1;
  const displayedTotalPages = Math.max(totalPages, 1);

  const updateDraftFilter = (key: keyof RegistrationFilters, value: string) => {
    setDraftFilters((current) => ({ ...current, [key]: value }));
  };

  const applyFilters = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFilters({ ...draftFilters, number: draftFilters.number.replace(/[^0-9]/g, "") });
    setPage(1);
  };

  const resetFilters = () => {
    setDraftFilters(EMPTY_FILTERS);
    setFilters(EMPTY_FILTERS);
    setPage(1);
  };

  const handleExport = async (type: "pdf" | "doc" | "xls") => {
    if (exportingType || totalCount === 0) return;

    setExportingType(type);
    try {
      const result = await cisternsApi.filterDetailsWithPagination({
        ...filterRequest,
        page: 1,
        pageSize: totalCount,
      });
      const fileBaseName =
        type === "pdf" ? "ReRegistrationsPDF" : type === "doc" ? "ReRegistrationsDOC" : "ReRegistrationsXLS";
      const extensionByType = { pdf: "pdf", doc: "docx", xls: "xlsx" } as const;
      const mimeByType = {
        pdf: "application/pdf",
        doc: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        xls: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      } as const;
      const response = await api.post(
        "/api/export/table",
        {
          type,
          columns: EXPORT_COLUMNS,
          data: result.railwayCisterns.map(getExportRow),
          fileName: fileBaseName,
        },
        { responseType: "blob" }
      );

      const url = window.URL.createObjectURL(new Blob([response.data], { type: mimeByType[type] }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `${fileBaseName}.${extensionByType[type]}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (exportError) {
      console.error(`Export re-registrations ${type.toUpperCase()} failed`, exportError);
      toast.error(exportError instanceof Error ? exportError.message : "Не удалось экспортировать список");
    } finally {
      setExportingType(null);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-3 text-3xl font-bold text-gray-900 dark:text-white">
          <CalendarDays className="h-8 w-8" />
          Перерегистрации вагонов
        </h1>
        <p className="mt-2 text-gray-600 dark:text-gray-400">
          Список вагонов по датам последней и следующей перерегистрации
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>Список перерегистраций</CardTitle>
            <div className="flex items-center gap-1 rounded-md border bg-background p-1">
              {(["doc", "pdf", "xls"] as const).map((type) => (
                <Button
                  key={type}
                  variant="ghost"
                  size="sm"
                  className="h-8 w-8 p-0"
                  title={`Экспорт ${type.toUpperCase()}`}
                  onClick={() => handleExport(type)}
                  disabled={!!exportingType || totalCount === 0}
                >
                  {exportingType === type ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Image
                      src={type === "doc" ? "/icon_word.svg" : type === "pdf" ? "/icon_pdf.png" : "/icon_excel.svg"}
                      alt={`Экспорт ${type.toUpperCase()}`}
                      width={16}
                      height={16}
                    />
                  )}
                </Button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={applyFilters} className="mb-4 flex flex-wrap items-end gap-3">
            <div className="w-full min-w-[180px] sm:w-48">
              <label className="mb-1 block text-xs text-muted-foreground">Номер вагона</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  inputMode="numeric"
                  value={draftFilters.number}
                  onChange={(event) => updateDraftFilter("number", event.target.value.replace(/[^0-9]/g, ""))}
                  placeholder="Номер вагона"
                  className="pl-9"
                />
              </div>
            </div>
            <div className="min-w-[160px] flex-1">
              <label className="mb-1 block text-xs text-muted-foreground">Последняя перерегистрация с</label>
              <Input
                type="date"
                value={draftFilters.lastDateFrom}
                onChange={(event) => updateDraftFilter("lastDateFrom", event.target.value)}
              />
            </div>
            <div className="min-w-[160px] flex-1">
              <label className="mb-1 block text-xs text-muted-foreground">Последняя перерегистрация по</label>
              <Input
                type="date"
                value={draftFilters.lastDateTo}
                onChange={(event) => updateDraftFilter("lastDateTo", event.target.value)}
              />
            </div>
            <div className="min-w-[160px] flex-1">
              <label className="mb-1 block text-xs text-muted-foreground">Следующая перерегистрация с</label>
              <Input
                type="date"
                value={draftFilters.nextDateFrom}
                onChange={(event) => updateDraftFilter("nextDateFrom", event.target.value)}
              />
            </div>
            <div className="min-w-[160px] flex-1">
              <label className="mb-1 block text-xs text-muted-foreground">Следующая перерегистрация по</label>
              <Input
                type="date"
                value={draftFilters.nextDateTo}
                onChange={(event) => updateDraftFilter("nextDateTo", event.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={isFetching}>
                {isFetching ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Search className="mr-2 h-4 w-4" />}
                Найти
              </Button>
              <Button type="button" variant="outline" onClick={resetFilters}>
                <RotateCcw className="mr-2 h-4 w-4" />
                Сбросить
              </Button>
            </div>
          </form>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>№ вагона</TableHead>
                <TableHead>Модель</TableHead>
                <TableHead>Собственник</TableHead>
                <TableHead>Регистрационный номер</TableHead>
                <TableHead>Последняя перерегистрация</TableHead>
                <TableHead>Следующая перерегистрация</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {error ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-red-600">
                    Не удалось загрузить список: {error.message}
                  </TableCell>
                </TableRow>
              ) : isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
                    Загрузка списка...
                  </TableCell>
                </TableRow>
              ) : cisterns.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                    По заданным условиям вагоны не найдены
                  </TableCell>
                </TableRow>
              ) : (
                cisterns.map((cistern) => (
                  <TableRow key={cistern.id}>
                    <TableCell>
                      <Link href={`/cisterns/${cistern.id}`} className="font-medium text-primary hover:underline">
                        {cistern.number}
                      </Link>
                    </TableCell>
                    <TableCell>{cistern.model?.name || "—"}</TableCell>
                    <TableCell>{cistern.owner?.name || "—"}</TableCell>
                    <TableCell>{cistern.registrationNumber || "—"}</TableCell>
                    <TableCell>{formatDate(cistern.reRegistrationDate)}</TableCell>
                    <TableCell>{formatDate(cistern.reRegistrationNextDate)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>Записей: {totalCount}</span>
              <label htmlFor="registration-page-size">На странице</label>
              <select
                id="registration-page-size"
                className="h-9 rounded-md border bg-background px-2 text-foreground"
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  setPage(1);
                }}
              >
                {[10, 25, 50, 100].map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                disabled={page <= 1 || isFetching}
                aria-label="Предыдущая страница"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm text-muted-foreground">
                Страница {page} из {displayedTotalPages}
              </span>
              <Button
                variant="outline"
                size="icon"
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                disabled={page >= totalPages || isFetching}
                aria-label="Следующая страница"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
