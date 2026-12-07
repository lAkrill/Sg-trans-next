"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle, 
  Button,
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow, 
  Skeleton,
  AutocompleteInput,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui";
import {
  Plus,
  Search,
  Train,
  Eye,
  Edit,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Loader2,
} from "lucide-react";
import {
  useCisterns,
  useDeleteCistern,
  useSearchCisterns,
  useCisternNumbers,
  useCisternFilterWithPagination,
  useDebounce,
} from "@/hooks";
import { cisternsApi } from "@/api/cisterns";
import { api } from "@/lib/api";
import { CisternFilters } from "@/components/cisterns/cistern-filters";
import { getCisternColumnLabel } from "@/lib/cisterns/columns";
import type {
  CisternsFilter,
  RailwayCisternDetailDTO,
  RailwayCisternListDTO,
  BacklightStatusDTO,
  FilterCriteria,
  SortCriteria,
  RailwayCisternFilterSortDTO,
} from "@/types/cisterns";

// Type for display in table - can be either detailed or list DTO
type DisplayCistern = RailwayCisternDetailDTO | RailwayCisternListDTO;

const SERVICE_END_DATE_COLUMN = "serviceenddate";
const EXTENSION_SERVICE_LIFE_DATE_COLUMN = "extensionservicelifedate";
const RE_REGISTRATION_DATE_COLUMN = "reregistrationdate";
const RE_REGISTRATION_NEXT_DATE_COLUMN = "reregistrationnextdate";

/** Ключи столбцов (lowercase) → свойства DTO (camelCase) */
const COLUMN_PROPERTY_ALIASES: Record<string, string> = {
  [RE_REGISTRATION_DATE_COLUMN]: "reRegistrationDate",
  [RE_REGISTRATION_NEXT_DATE_COLUMN]: "reRegistrationNextDate",
  [EXTENSION_SERVICE_LIFE_DATE_COLUMN]: "extensionServiceLifeDate",
  builddate: "buildDate",
  commissioningdate: "commissioningDate",
  registrationdate: "registrationDate",
  createdat: "createdAt",
  updatedat: "updatedAt",
  axlecount: "axleCount",
  fillingvolume: "fillingVolume",
  loadcapacity: "loadCapacity",
  tareweight: "tareWeight",
  tareweight2: "tareWeight2",
  tareweight3: "tareWeight3",
  initialtareweight: "initialTareWeight",
  serialnumber: "serialNumber",
  registrationnumber: "registrationNumber",
  dangerclass: "dangerClass",
  servicelifeyears: "serviceLifeYears",
  techconditions: "techConditions",
  testpressure: "testPressure",
  periodmajorrepair: "periodMajorRepair",
  periodperiodictest: "periodPeriodicTest",
  periodintermediatetest: "periodIntermediateTest",
  perioddepotrepair: "periodDepotRepair",
};

const isDateLikeField = (field: string, propertyName: string): boolean => {
  const key = `${field} ${propertyName}`.toLowerCase();
  return key.includes("date") || key.includes("period");
};

const NUMBER_EXPORT_COLUMNS = new Set([
  "tareweight",
  "tareweight2",
  "tareweight3",
  "initialtareweight",
  "loadcapacity",
  "length",
  "axlecount",
  "volume",
  "fillingvolume",
  "pressure",
  "testpressure",
  "servicelifeyears",
  "dangerclass",
]);

const getExportColumnType = (column: string): "string" | "date" | "number" => {
  const key = column.toLowerCase();
  if (key.includes("date") || key.includes("period") || key === SERVICE_END_DATE_COLUMN) {
    return "date";
  }
  if (NUMBER_EXPORT_COLUMNS.has(key)) return "number";
  return "string";
};

const resolveRecordProperty = (
  record: Record<string, unknown>,
  field: string
): { propertyName: string; value: unknown } | null => {
  const aliased = COLUMN_PROPERTY_ALIASES[field];
  if (aliased && aliased in record) {
    return { propertyName: aliased, value: record[aliased] };
  }

  if (!field.includes(".")) {
    const matchedKey = Object.keys(record).find(
      (key) => key.toLowerCase() === field.toLowerCase()
    );
    if (matchedKey) {
      return { propertyName: matchedKey, value: record[matchedKey] };
    }
  }

  const toCamelCase = (str: string) =>
    str
      .split(".")
      .map((part, index) =>
        index === 0 ? part : part.charAt(0).toUpperCase() + part.slice(1)
      )
      .join("");

  const propertyName = aliased ?? toCamelCase(field);
  if (propertyName in record) {
    return { propertyName, value: record[propertyName] };
  }

  return null;
};

const formatDisplayDate = (value: string): string => {
  const parsed = parseLocalDate(value);
  return parsed
    ? parsed.toLocaleDateString("ru-RU")
    : new Date(value).toLocaleDateString("ru-RU");
};

const DEFAULT_SORT_FIELDS: SortCriteria[] = [
  { fieldName: "railwaycisternstatus.name", descending: true },
];

const isDefaultSortFields = (fields: SortCriteria[]): boolean =>
  fields.length === 1 &&
  fields[0].fieldName === DEFAULT_SORT_FIELDS[0].fieldName &&
  fields[0].descending === DEFAULT_SORT_FIELDS[0].descending;

const countActiveFilterCriteria = (filters: FilterCriteria): number => {
  let count = 0;

  Object.values(filters).forEach((value) => {
    if (value !== undefined && value !== null && value !== "") {
      if (Array.isArray(value) && value.length > 0) count++;
      else if (typeof value === "object" && value !== null) {
        const rangeValues = Object.values(value);
        if (rangeValues.some((v) => v !== undefined && v !== null && v !== "")) count++;
      } else if (!Array.isArray(value)) count++;
    }
  });

  return count;
};

/** Очистка фильтров под POST /api/railway-cisterns/filter (без пустых строк/диапазонов). */
const sanitizeFiltersForApi = (filters: FilterCriteria): FilterCriteria | undefined => {
  const result: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === null || value === "") continue;

    if (Array.isArray(value)) {
      if (value.length > 0) result[key] = value;
      continue;
    }

    if (typeof value === "object") {
      const range: Record<string, unknown> = {};
      for (const [rangeKey, rangeValue] of Object.entries(value)) {
        if (rangeValue !== undefined && rangeValue !== null && rangeValue !== "") {
          range[rangeKey] = rangeValue;
        }
      }
      if (Object.keys(range).length > 0) result[key] = range;
      continue;
    }

    result[key] = value;
  }

  return Object.keys(result).length > 0 ? (result as FilterCriteria) : undefined;
};

const parseLocalDate = (value: string | undefined): Date | null => {
  if (!value) return null;

  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (dateOnlyMatch) {
    const [, year, month, day] = dateOnlyMatch;
    return new Date(Number(year), Number(month) - 1, Number(day));
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const startOfLocalDay = (date: Date): Date =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

const getServiceEndDate = (cistern: DisplayCistern): Date | null => {
  const record = cistern as unknown as Record<string, unknown>;
  const extensionServiceLifeDate =
    (record.extensionServiceLifeDate as string | undefined) ||
    (record.extensionservicelifedate as string | undefined);

  const extensionDate = parseLocalDate(extensionServiceLifeDate);
  if (extensionDate) {
    return startOfLocalDay(extensionDate);
  }

  const buildDate =
    (record.buildDate as string | undefined) ||
    (record.builddate as string | undefined);
  const serviceLifeYearsRaw = record.serviceLifeYears ?? record.servicelifeyears;
  const serviceLifeYears =
    serviceLifeYearsRaw == null || serviceLifeYearsRaw === ""
      ? NaN
      : Number(serviceLifeYearsRaw);

  const start = parseLocalDate(buildDate);
  if (!start || Number.isNaN(serviceLifeYears)) {
    return null;
  }

  const end = startOfLocalDay(start);
  end.setFullYear(end.getFullYear() + serviceLifeYears);
  return end;
};

const formatServiceEndDate = (cistern: DisplayCistern): string => {
  const endDate = getServiceEndDate(cistern);
  return endDate ? endDate.toLocaleDateString("ru-RU") : "";
};

const formatExtensionServiceLifeDate = (cistern: DisplayCistern): string => {
  const record = cistern as unknown as Record<string, unknown>;
  const value =
    (record.extensionServiceLifeDate as string | undefined) ||
    (record.extensionservicelifedate as string | undefined);
  const date = parseLocalDate(value);
  return date ? date.toLocaleDateString("ru-RU") : "—";
};

type BacklightFields = BacklightStatusDTO & {
  status?: number;
  description?: string;
};

const getBacklight = (
  cistern: DisplayCistern
): { status?: number; description: string } => {
  const backlight = (cistern as RailwayCisternDetailDTO).backlightStatus as
    | BacklightFields
    | undefined;
  if (!backlight) return { description: "" };

  const rawStatus = backlight.Status ?? backlight.status;
  const status = rawStatus == null ? undefined : Number(rawStatus);
  const description = (backlight.Description ?? backlight.description ?? "").trim();

  return {
    status: status != null && !Number.isNaN(status) ? status : undefined,
    description,
  };
};

/** Приоритет фона: красный (срок истёк), жёлтый (Status === 2), розовый (истекает в течение года), бледно-жёлтый (Status === 1) */
const getCisternRowClass = (cistern: DisplayCistern): string | undefined => {
  const endDate = getServiceEndDate(cistern);
  const today = startOfLocalDay(new Date());
  const backlightStatus = getBacklight(cistern).status;

  if (endDate && endDate < today) {
    return "bg-[lab(69_60.78_30.83)] hover:bg-[lab(69_60.78_30.83)]";
  }

  if (backlightStatus === 2) {
    return "bg-yellow-200 hover:bg-yellow-200";
  }

  if (endDate) {
    const inOneYear = new Date(today);
    inOneYear.setFullYear(inOneYear.getFullYear() + 1);
    if (endDate <= inOneYear) {
      return "bg-pink-100 hover:bg-pink-100";
    }
  }

  if (backlightStatus === 1) {
    return "bg-yellow-100 hover:bg-yellow-100";
  }

  return undefined;
};

// Helper function to safely get display values
const getDisplayValue = (cistern: DisplayCistern, field: string): string => {
  const value = getRawDisplayValue(cistern, field);
  return value.trim() === "" ? "-" : value;
};

const getRawDisplayValue = (cistern: DisplayCistern, field: string): string => {
  if (field === SERVICE_END_DATE_COLUMN) {
    return formatServiceEndDate(cistern);
  }
  if (field === EXTENSION_SERVICE_LIFE_DATE_COLUMN) {
    return formatExtensionServiceLifeDate(cistern);
  }

  const record = cistern as unknown as Record<string, unknown>;
  const resolved = resolveRecordProperty(record, field);

  // Try to get value from the object directly (for dynamic objects from filter API)
  if (resolved) {
    const { propertyName, value } = resolved;
    if (value == null || value === "") return "";

    if (typeof value === "string" && isDateLikeField(field, propertyName)) {
      return formatDisplayDate(value);
    }

    return String(value);
  }

  const detailCistern = cistern as RailwayCisternDetailDTO;
  switch (field) {
    case "number":
      return detailCistern.number || "";
    case "manufacturer.name":
      return detailCistern.manufacturer?.name || "";
    case "builddate":
      return detailCistern.buildDate ? formatDisplayDate(detailCistern.buildDate) : "";
    case "type.name":
      return detailCistern.type?.name || "";
    case "model.name":
      return detailCistern.model?.name || "";
    case "owner.name":
      return detailCistern.owner?.name || "";
    case "registrar.name":
      return detailCistern.registrar?.name || "";
    case "railwaycisternstatus.name":
      return detailCistern.railwayCisternStatus?.name || "";
    case "affiliation.value":
      return detailCistern.affiliation?.value || "";
    case "axlecount":
      return detailCistern.axleCount?.toString() || "";
    case "volume":
      return detailCistern.volume?.toString() || "";
    case "fillingvolume":
      return detailCistern.fillingVolume?.toString() || "";
    case "loadcapacity":
      return detailCistern.loadCapacity?.toString() || "";
    case "tareweight":
      return detailCistern.tareWeight?.toString() || "";
    case "substance":
      return detailCistern.substance || "";
    case "serialnumber":
      return detailCistern.serialNumber || "";
    case "registrationnumber":
      return detailCistern.registrationNumber || "";
    case "dangerclass":
      return detailCistern.dangerClass?.toString() || "";
    case "servicelifeyears":
      return detailCistern.serviceLifeYears?.toString() || "";
    case "length":
      return detailCistern.length?.toString() || "";
    case "commissioningdate":
      return detailCistern.commissioningDate
        ? formatDisplayDate(detailCistern.commissioningDate)
        : "";
    case "registrationdate":
      return detailCistern.registrationDate
        ? formatDisplayDate(detailCistern.registrationDate)
        : "";
    case RE_REGISTRATION_DATE_COLUMN:
      return detailCistern.reRegistrationDate
        ? formatDisplayDate(detailCistern.reRegistrationDate)
        : "";
    case RE_REGISTRATION_NEXT_DATE_COLUMN:
      return detailCistern.reRegistrationNextDate
        ? formatDisplayDate(detailCistern.reRegistrationNextDate)
        : "";
    case "periodmajorrepair":
      return detailCistern.periodMajorRepair
        ? formatDisplayDate(detailCistern.periodMajorRepair)
        : "";
    case "periodperiodictest":
      return detailCistern.periodPeriodicTest
        ? formatDisplayDate(detailCistern.periodPeriodicTest)
        : "";
    case "periodintermediatetest":
      return detailCistern.periodIntermediateTest
        ? formatDisplayDate(detailCistern.periodIntermediateTest)
        : "";
    case "perioddepotrepair":
      return detailCistern.periodDepotRepair
        ? formatDisplayDate(detailCistern.periodDepotRepair)
        : "";
    case "createdat":
      return detailCistern.createdAt ? formatDisplayDate(detailCistern.createdAt) : "";
    case "updatedat":
      return detailCistern.updatedAt ? formatDisplayDate(detailCistern.updatedAt) : "";
    default:
      return "";
  }
};

export default function CisternsPage() {
  const router = useRouter();
  const [filter, setFilter] = useState<CisternsFilter>({
    page: 1,
    pageSize: 10,
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [isSearchMode, setIsSearchMode] = useState(false);
  const [isFilterMode, setIsFilterMode] = useState(false);
  // Client-side pagination for search results
  const [searchPage, setSearchPage] = useState(1);
  const [searchPageSize, setSearchPageSize] = useState(10);
  // Advanced filters state
  const [advancedFilters, setAdvancedFilters] = useState<FilterCriteria>({});
  const [sortFields, setSortFields] = useState<SortCriteria[]>(DEFAULT_SORT_FIELDS);
  const [visibleColumns, setVisibleColumns] = useState<string[]>([
    "number",
    "manufacturer.name",
    "builddate",
    "serviceenddate",
    "extensionservicelifedate",
    "type.name",
    "model.name",
    "owner.name",
    "registrationnumber",
    "railwaycisternstatus.name",
  ]);
  const [exportingType, setExportingType] = useState<"pdf" | "doc" | "xls" | null>(null);

  // Debounce search term for API calls
  const debouncedSearchTerm = useDebounce(searchTerm, 500);

  // Build filter request for POST /api/railway-cisterns/filter
  const filterRequest: RailwayCisternFilterSortDTO = useMemo(
    () => ({
      filters: sanitizeFiltersForApi(advancedFilters),
      sortFields: sortFields,
      page: filter.page,
      pageSize: filter.pageSize,
    }),
    [advancedFilters, sortFields, filter.page, filter.pageSize]
  );

  const { data: cisternsData, isLoading, error } = useCisterns(isSearchMode || isFilterMode ? undefined : filter);
  const {
    data: searchResults,
    isLoading: isSearchLoading,
    error: searchError,
  } = useSearchCisterns(debouncedSearchTerm, isSearchMode);
  const {
    data: filterResults,
    isLoading: isFilterLoading,
    error: filterError,
  } = useCisternFilterWithPagination(filterRequest, isFilterMode && !isSearchMode);

  // Autocomplete for cistern numbers (only when typing)
  const { data: allCisternNumbers = [], isLoading: isLoadingNumbers } = useCisternNumbers();

  // Отсортированные и отфильтрованные предложения номеров
  const sortedNumberSuggestions = useMemo(() => {
    if (!searchTerm.trim()) {
      // Если нет поискового запроса, возвращаем первые 10 номеров отсортированные по алфавиту
      return allCisternNumbers
        .slice()
        .sort((a, b) => a.localeCompare(b, "ru", { numeric: true }))
        .slice(0, 10);
    }

    const searchLower = searchTerm.toLowerCase();

    // Фильтруем только номера, которые НАЧИНАЮТСЯ с введенного текста
    const filtered = allCisternNumbers.filter((number) => number.toLowerCase().startsWith(searchLower));

    // Сортируем по алфавиту (с учетом числовых значений)
    return filtered.sort((a, b) => a.localeCompare(b, "ru", { numeric: true })).slice(0, 15); // Ограничиваем количество предложений
  }, [allCisternNumbers, searchTerm]);

  const deleteMutation = useDeleteCistern();

  // Switch between search, filter and normal mode based on search term and filters.
  // Default status sort alone must not force filter mode — otherwise the normal list never loads.
  useEffect(() => {
    const hasSearchTerm = debouncedSearchTerm.trim().length > 0;
    const hasActiveFilters = countActiveFilterCriteria(advancedFilters) > 0;
    const hasCustomSort = sortFields.length > 0 && !isDefaultSortFields(sortFields);
    const hasFilters = hasActiveFilters || hasCustomSort;

    setIsSearchMode(hasSearchTerm);
    setIsFilterMode(hasFilters && !hasSearchTerm);

    // Reset pagination when switching modes
    if (hasSearchTerm) {
      setSearchPage(1);
    } else if (hasFilters) {
      setFilter((prev) => (prev.page === 1 ? prev : { ...prev, page: 1 }));
    }
  }, [debouncedSearchTerm, advancedFilters, sortFields]);

  // Client-side pagination for search results
  const paginatedSearchResults =
    isSearchMode && searchResults
      ? searchResults.slice((searchPage - 1) * searchPageSize, searchPage * searchPageSize)
      : [];

  const searchTotalPages = isSearchMode && searchResults ? Math.ceil(searchResults.length / searchPageSize) : 0;

  // Determine which data to display and loading state
  const displayData = isSearchMode
    ? paginatedSearchResults
    : isFilterMode
    ? filterResults?.railwayCisterns
    : cisternsData?.railwayCisterns;

  const displayLoading = isSearchMode ? isSearchLoading : isFilterMode ? isFilterLoading : isLoading;

  const displayError = isSearchMode ? searchError : isFilterMode ? filterError : error;

  const totalCount = isSearchMode
    ? searchResults?.length || 0
    : isFilterMode
    ? filterResults?.totalCount || 0
    : cisternsData?.totalCount || 0;

  const currentPage = isSearchMode
    ? searchPage
    : isFilterMode
    ? filterResults?.currentPage || 1
    : cisternsData?.currentPage || 1;

  const totalPages = isSearchMode
    ? searchTotalPages
    : isFilterMode
    ? filterResults?.totalPages || 1
    : cisternsData?.totalPages || 1;

  const pageSize = isSearchMode
    ? searchPageSize
    : isFilterMode
    ? filterResults?.pageSize || 10
    : cisternsData?.pageSize || 10;
  const handleSearch = useCallback((value: string) => {
    const numericValue = value.replace(/[^0-9]/g, "");
    setSearchTerm(numericValue);
    // Reset pagination when searching
    if (!numericValue) {
      setFilter((prev) => ({ ...prev, page: 1 }));
    } else {
      setSearchPage(1);
    }
  }, []);

  // Функция для поиска цистерны по номеру и перехода к её паспорту
  const handleCisternSelect = useCallback(
    async (cisternNumber: string) => {
      try {
        // Сначала выполняем поиск, чтобы найти ID цистерны по номеру
        const searchResults = await cisternsApi.search(cisternNumber);
        const exactMatch = searchResults.find(
          (cistern: RailwayCisternDetailDTO) => cistern.number.toLowerCase() === cisternNumber.toLowerCase()
        );

        if (exactMatch) {
          // Переходим к паспорту цистерны
          router.push(`/cisterns/${exactMatch.id}`);
        } else {
          // Если точного совпадения нет, выполняем обычный поиск
          setSearchTerm(cisternNumber);
          setSearchPage(1);
        }
      } catch (error) {
        console.error("Error searching for cistern:", error);
        // В случае ошибки выполняем обычный поиск
        setSearchTerm(cisternNumber);
        setSearchPage(1);
      }
    },
    [router]
  );

  const handlePageChange = (page: number) => {
    if (isSearchMode) {
      setSearchPage(page);
    } else if (isFilterMode) {
      setFilter((prev) => ({ ...prev, page }));
    } else {
      setFilter((prev) => ({ ...prev, page }));
    }
  };

  const handlePageSizeChange = (newPageSize: number) => {
    if (isSearchMode) {
      setSearchPageSize(newPageSize);
      setSearchPage(1);
    } else if (isFilterMode) {
      setFilter((prev) => ({ ...prev, pageSize: newPageSize, page: 1 }));
    } else {
      setFilter((prev) => ({ ...prev, pageSize: newPageSize, page: 1 }));
    }
  };

  // Filter handlers
  const handleFiltersChange = useCallback((newFilters: FilterCriteria) => {
    setAdvancedFilters(newFilters);
  }, []);

  const handleSortFieldsChange = useCallback((newSortFields: SortCriteria[]) => {
    setSortFields(newSortFields);
  }, []);

  const handleVisibleColumnsChange = useCallback((newVisibleColumns: string[]) => {
    setVisibleColumns(newVisibleColumns);
  }, []);

  const handleApplyFilters = useCallback(() => {
    // Filters will be applied automatically via useEffect when advancedFilters or sortFields change
    setFilter((prev) => ({ ...prev, page: 1 }));
  }, []);

  const handleClearFilters = useCallback(() => {
    setAdvancedFilters({});
    setSortFields(DEFAULT_SORT_FIELDS);
    setVisibleColumns([
      "number",
      "manufacturer.name",
      "builddate",
      "serviceenddate",
      "extensionservicelifedate",
      "type.name",
      "model.name",
      "owner.name",
      "registrationnumber",
      "railwaycisternstatus.name",
    ]);
    setFilter((prev) => ({ ...prev, page: 1 }));
  }, []);

  // Count active filters (default status sort is not an "active" filter)
  const activeFiltersCount = useMemo(() => {
    let count = countActiveFilterCriteria(advancedFilters);

    if (!isDefaultSortFields(sortFields)) {
      count += sortFields.length;
    }

    return count;
  }, [advancedFilters, sortFields]);

  const handleExport = useCallback(
    async (type: "pdf" | "doc" | "xls") => {
      if (totalCount <= 0 || exportingType) return;

      setExportingType(type);
      try {
        let rows: DisplayCistern[] = [];

        if (isSearchMode) {
          rows = searchResults ?? [];
        } else if (isFilterMode) {
          // Повторный запрос фильтра: все записи на одной странице
          const result = await cisternsApi.filterWithPagination({
            ...filterRequest,
            page: 1,
            pageSize: Math.max(totalCount, 1),
          });
          rows = result.railwayCisterns;
        } else {
          const result = await cisternsApi.getAll({
            page: 1,
            pageSize: Math.max(totalCount, 1),
          });
          rows = result.railwayCisterns;
        }

        const columns = visibleColumns.map((column) => ({
          key: column,
          label: getCisternColumnLabel(column),
          type: getExportColumnType(column),
        }));

        const data = rows.map((cistern) => {
          const row: Record<string, string> = {};
          for (const col of columns) {
            row[col.key] = getDisplayValue(cistern, col.key);
          }
          return row;
        });

        const extensionByType: Record<"pdf" | "doc" | "xls", string> = {
          pdf: "pdf",
          doc: "docx",
          xls: "xlsx",
        };
        const mimeByType: Record<"pdf" | "doc" | "xls", string> = {
          pdf: "application/pdf",
          doc: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          xls: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        };
        const fileBaseName =
          type === "pdf" ? "CisternsExportPDF" : type === "doc" ? "CisternsExportDOC" : "CisternsExportXLS";

        const response = await api.post(
          "/api/export/table",
          {
            type,
            columns,
            data,
            fileName: fileBaseName,
          },
          { responseType: "blob" }
        );

        const url = window.URL.createObjectURL(
          new Blob([response.data], { type: mimeByType[type] })
        );
        const link = document.createElement("a");
        link.href = url;
        link.download = `${fileBaseName}.${extensionByType[type]}`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
      } catch (error) {
        console.error(`Export cisterns ${type.toUpperCase()} failed`, error);
      } finally {
        setExportingType(null);
      }
    },
    [
      exportingType,
      filterRequest,
      isFilterMode,
      isSearchMode,
      searchResults,
      totalCount,
      visibleColumns,
    ]
  );

  const handleDelete = async (id: string) => {
    if (confirm("Вы уверены, что хотите удалить эту цистерну?")) {
      try {
        await deleteMutation.mutateAsync(id);
      } catch (error) {
        console.error("Error deleting cistern:", error);
      }
    }
  };

  // Pagination component
  const Pagination = () => {
    // Hide pagination if there's only one page or less
    if (totalPages <= 1) return null;

    const startItem = (currentPage - 1) * pageSize + 1;
    const endItem = Math.min(currentPage * pageSize, totalCount);

    const getVisiblePages = () => {
      const delta = 1;
      const range = [];
      const rangeWithDots = [];

      for (let i = Math.max(2, currentPage - delta); i <= Math.min(totalPages - 1, currentPage + delta); i++) {
        range.push(i);
      }

      if (currentPage - delta > 2) {
        rangeWithDots.push(1, "...");
      } else {
        rangeWithDots.push(1);
      }

      rangeWithDots.push(...range);

      if (currentPage + delta < totalPages - 1) {
        rangeWithDots.push("...", totalPages);
      } else if (totalPages > 1) {
        rangeWithDots.push(totalPages);
      }

      return rangeWithDots;
    };

    return (
      <div className="flex items-center justify-between px-2">
        <div className="flex items-center space-x-2">
          <p className="text-sm text-gray-700 dark:text-gray-300">
            Показано {startItem}-{endItem} из {totalCount} записей
          </p>
          <select
            value={pageSize}
            onChange={(e) => handlePageSizeChange(Number(e.target.value))}
            className="ml-2 text-sm border rounded px-2 py-1 bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600"
          >
            <option value={5}>5 на странице</option>
            <option value={10}>10 на странице</option>
            <option value={25}>25 на странице</option>
            <option value={50}>50 на странице</option>
          </select>
        </div>

        <div className="flex items-center space-x-1">
          <Button variant="outline" size="sm" onClick={() => handlePageChange(1)} disabled={currentPage === 1}>
            <ChevronsLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handlePageChange(currentPage - 1)}
            disabled={currentPage === 1}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>

          {getVisiblePages().map((pageNum, index) => (
            <Button
              key={index}
              variant={pageNum === currentPage ? "default" : "outline"}
              size="sm"
              onClick={() => typeof pageNum === "number" && handlePageChange(pageNum)}
              disabled={typeof pageNum !== "number"}
              className="min-w-[40px]"
            >
              {pageNum}
            </Button>
          ))}

          <Button
            variant="outline"
            size="sm"
            onClick={() => handlePageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handlePageChange(totalPages)}
            disabled={currentPage === totalPages}
          >
            <ChevronsRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    );
  };

  // Table skeleton for loading state
  const TableSkeleton = () => (
    <Table>
      <TableHeader>
        <TableRow>
          {visibleColumns.map((_, index) => (
            <TableHead key={index}>
              <Skeleton className="h-4 w-20" />
            </TableHead>
          ))}
          <TableHead>
            <Skeleton className="h-4 w-20" />
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {Array.from({ length: 10 }).map((_, rowIndex) => (
          <TableRow key={rowIndex}>
            {visibleColumns.map((column, colIndex) => (
              <TableCell key={`${rowIndex}-${column}`}>
                <Skeleton className={`h-4 ${colIndex === 0 ? "w-32" : "w-24"}`} />
              </TableCell>
            ))}
            <TableCell>
              <Skeleton className="h-4 w-24" />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );

  if (displayError) {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
            <Train className="h-8 w-8" />
            Цистерны
          </h1>
        </div>
        <Card>
          <CardContent className="p-6">
            <div className="text-center text-red-600">
              Ошибка загрузки данных: {displayError instanceof Error ? displayError.message : "Неизвестная ошибка"}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex gap-3 max-lg:flex-col">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
          <Train className="h-8 w-8" />
          Вагоны-цистерны
        </h1>
        <p className="mt-2 text-gray-600 dark:text-gray-400">Управление железнодорожными вагонами-цистернами</p>
      </div>

      {/* Controls */}
      <div className="flex justify-between items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4 z-10" />
          <AutocompleteInput
            value={searchTerm}
            onChange={handleSearch}
            onSelect={handleCisternSelect}
            suggestions={sortedNumberSuggestions}
            placeholder="Поиск по номеру цистерны..."
            className="pl-10"
            inputMode="numeric"
            isLoading={isLoadingNumbers}
          />
        </div>

        <div className="flex gap-2 items-center">
          <div className="flex items-center gap-1 rounded-md border bg-background p-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              title="Экспорт DOC"
              onClick={() => handleExport("doc")}
              disabled={!!exportingType || displayLoading || totalCount <= 0}
            >
              {exportingType === "doc" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Image src="/icon_word.svg" alt="Экспорт DOC" width={16} height={16} />
              )}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              title="Экспорт PDF"
              onClick={() => handleExport("pdf")}
              disabled={!!exportingType || displayLoading || totalCount <= 0}
            >
              {exportingType === "pdf" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Image src="/icon_pdf.png" alt="Экспорт PDF" width={16} height={16} />
              )}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              title="Экспорт XLS"
              onClick={() => handleExport("xls")}
              disabled={!!exportingType || displayLoading || totalCount <= 0}
            >
              {exportingType === "xls" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Image src="/icon_excel.svg" alt="Экспорт XLS" width={16} height={16} />
              )}
            </Button>
          </div>
          <CisternFilters
            filters={advancedFilters}
            sortFields={sortFields}
            visibleColumns={visibleColumns}
            onFiltersChange={handleFiltersChange}
            onSortFieldsChange={handleSortFieldsChange}
            onVisibleColumnsChange={handleVisibleColumnsChange}
            onApplyFilters={handleApplyFilters}
            onClearFilters={handleClearFilters}
            activeFiltersCount={activeFiltersCount}
          />
          <Link href="/cisterns/create">
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Добавить вагон-цистерну
            </Button>
          </Link>
        </div>
      </div>

      {/* Content */}
      <Card>
        <CardHeader>
          <div className="flex gap-2 items-center">
            <CardTitle>
              {isSearchMode
                ? `Результаты поиска: "${searchTerm}"`
                : isFilterMode
                ? "Результаты фильтрации"
                : "Список вагонов-цистерн"}
            </CardTitle>
            <CardDescription>
              {isSearchMode
                ? `Найдено: ${totalCount}`
                : isFilterMode
                ? `Отфильтровано: ${totalCount}`
                : `Всего записей: ${totalCount}`}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="-mt-4">
          {displayLoading ? (
            <TableSkeleton />
          ) : !displayData?.length ? (
            <div className="flex items-center justify-center py-8">
              <div className="text-center">
                <Train className="h-12 w-12 mx-auto text-gray-400 mb-4" />
                <p className="text-gray-600 dark:text-gray-400">
                  {isSearchMode
                    ? `Вагоны-цистерны с номером "${searchTerm}" не найдены`
                    : isFilterMode
                    ? "По заданным фильтрам вагоны-цистерны не найдены"
                    : "Нет данных для отображения"}
                </p>
              </div>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    {visibleColumns.map((column) => (
                      <TableHead
                        key={column}
                        className={column === "type.name" ? "w-[16rem] min-w-[16rem]" : undefined}
                      >
                        {getCisternColumnLabel(column)}
                      </TableHead>
                    ))}
                    <TableHead className="text-right">Действия</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayData.map((cistern, index) => {
                    const rowKey = `${cistern.id}-${index}`;
                    const backlightDescription = getBacklight(cistern).description;
                    const row = (
                      <TableRow
                        key={backlightDescription ? undefined : rowKey}
                        className={getCisternRowClass(cistern)}
                      >
                        {visibleColumns.map((column) => (
                          <TableCell
                            key={`${cistern.id}-${column}`}
                            className={
                              column === "number"
                                ? "font-medium"
                                : column === "type.name"
                                ? "w-[16rem] min-w-[16rem] max-w-[16rem] whitespace-normal break-words"
                                : undefined
                            }
                          >
                            {column === "number" ? (
                              <Link href={`/cisterns/${cistern.id}`} className="text-primary hover:underline">
                                {getDisplayValue(cistern, column)}
                              </Link>
                            ) : (
                              getDisplayValue(cistern, column)
                            )}
                          </TableCell>
                        ))}
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Link href={`/cisterns/${cistern.id}`}>
                              <Button variant="outline" size="sm">
                                <Eye className="h-4 w-4" />
                              </Button>
                            </Link>
                            <Link href={`/cisterns/${cistern.id}/edit`}>
                              <Button variant="outline" size="sm">
                                <Edit className="h-4 w-4" />
                              </Button>
                            </Link>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleDelete(cistern.id)}
                              disabled={deleteMutation.isPending}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );

                    if (!backlightDescription) {
                      return row;
                    }

                    return (
                      <Tooltip key={rowKey} delayDuration={1000}>
                        <TooltipTrigger asChild>{row}</TooltipTrigger>
                        <TooltipContent className="max-w-sm whitespace-pre-wrap text-left">
                          {backlightDescription}
                        </TooltipContent>
                      </Tooltip>
                    );
                  })}
                </TableBody>
              </Table>

              {/* Pagination */}
              <div className="mt-4">
                <Pagination />
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
