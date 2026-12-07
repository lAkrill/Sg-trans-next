import { api } from '@/lib/api';
import type {
  RailwayCisternDetailDTO,
  RailwayCisternListDTO,
  CreateRailwayCisternDTO,
  UpdateRailwayCisternDTO,
  CisternsFilter,
  PaginatedCisternsResponse,
  FilteredCisternsResponse,
  RailwayCisternFilterSortDTO,
  SavedFilter,
  CreateSavedFilterDTO,
  UpdateSavedFilterDTO,
  FilteredCisternsApiResponse,
  RailwayCisternIdAndNumberDTO,
  RailwayCisternRepairsFilterListDTO,
  RailwayCisternRepairsFilterRequestDTO,
  DateRange,
} from '@/types/cisterns';

const CISTERNS_ENDPOINT = '/api/railway-cisterns';

interface PaginatedCisternDetailsApiResponse {
  items?: RailwayCisternDetailDTO[];
  Items?: RailwayCisternDetailDTO[];
  pageNumber?: number;
  PageNumber?: number;
  totalCount?: number;
  TotalCount?: number;
  pageSize?: number;
  PageSize?: number;
  totalPages?: number;
  TotalPages?: number;
}

const REPAIRS_FILTER_DATE_RANGE_KEYS = [
  'buildDate',
  'commissioningDate',
  'commissioningEndDate',
  'periodMajorRepair',
  'periodPeriodicTest',
  'periodIntermediateTest',
  'periodDepotRepair',
  'periodPPRRepair',
  'periodPaintRepair',
  'planPeriodMajorRepair',
  'planPeriodPeriodicTest',
  'planPeriodIntermediateTest',
  'planPeriodDepotRepair',
  'planPeriodPPRRepair',
] as const satisfies readonly (keyof RailwayCisternRepairsFilterRequestDTO)[];

function toYmdDateString(value?: string): string | undefined {
  if (value == null || value === '') return undefined;
  const head = value.includes('T') ? value.split('T')[0] : value.slice(0, 10);
  return head || undefined;
}

function currentRequestDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function normalizeRepairsFilterDateRange(range?: DateRange): DateRange | undefined {
  if (!range) return undefined;
  const from = toYmdDateString(range.from);
  const to = toYmdDateString(range.to);
  if (!from && !to) return undefined;
  const out: DateRange = {};
  if (from) out.from = from;
  if (to) out.to = to;
  return out;
}

/** Тело POST repairs-filter: все даты в полях диапазонов только `YYYY-MM-DD`. */
function serializeRepairsFilterRequest(
  data: RailwayCisternRepairsFilterRequestDTO
): RailwayCisternRepairsFilterRequestDTO {
  const out: RailwayCisternRepairsFilterRequestDTO = {
    ...data,
    isAnd: data.isAnd ?? true,
    requestDate: currentRequestDate(),
  };
  for (const key of REPAIRS_FILTER_DATE_RANGE_KEYS) {
    const normalized = normalizeRepairsFilterDateRange(data[key] as DateRange | undefined);
    if (normalized) (out as Record<string, unknown>)[key] = normalized;
    else delete (out as Record<string, unknown>)[key];
  }
  return out;
}

function toOptionalDateString(value: unknown): string | undefined {
  if (value == null || value === "") return undefined;
  if (typeof value === "string") return value.split("T")[0] || undefined;
  if (
    typeof value === "object" &&
    value !== null &&
    "year" in value &&
    "month" in value &&
    "day" in value
  ) {
    const { year, month, day } = value as { year: number; month: number; day: number };
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }
  return undefined;
}

function normalizeRepairsFilterListItem(
  raw: RailwayCisternRepairsFilterListDTO & Record<string, unknown>
): RailwayCisternRepairsFilterListDTO {
  return {
    ...raw,
    periodDetachRepair: toOptionalDateString(raw.periodDetachRepair ?? raw.PeriodDetachRepair),
  };
}

export const cisternsApi = {
  // Get paginated list of cisterns
  getAll: async (filter?: CisternsFilter): Promise<PaginatedCisternsResponse> => {
    const params = new URLSearchParams();
    
    // Note: search is not supported by /detailed/paged endpoint
    // if (filter?.search) params.append('search', filter.search);
    if (filter?.manufacturerId) params.append('manufacturerId', filter.manufacturerId);
    if (filter?.typeId) params.append('typeId', filter.typeId);
    if (filter?.ownerId) params.append('ownerId', filter.ownerId);
    if (filter?.affiliationId) params.append('affiliationId', filter.affiliationId);
    if (filter?.page) params.append('page', filter.page.toString());
    if (filter?.pageSize) params.append('pageSize', filter.pageSize.toString());

    const queryString = params.toString();
    const url = queryString ? `${CISTERNS_ENDPOINT}/detailed/paged?${queryString}` : `${CISTERNS_ENDPOINT}/detailed/paged`;
    
    const response = await api.get<PaginatedCisternsResponse>(url);
    return response.data;
  },

  // Get cistern by ID
  getById: async (id: string): Promise<RailwayCisternDetailDTO> => {
    const response = await api.get<RailwayCisternDetailDTO>(`${CISTERNS_ENDPOINT}/${id}`);
    return response.data;
  },

  // Create new cistern
  create: async (data: CreateRailwayCisternDTO): Promise<RailwayCisternDetailDTO> => {
    const response = await api.post<RailwayCisternDetailDTO>(CISTERNS_ENDPOINT, data);
    return response.data;
  },

  // Update cistern
  update: async (id: string, data: UpdateRailwayCisternDTO): Promise<RailwayCisternDetailDTO> => {
    const response = await api.put<RailwayCisternDetailDTO>(`${CISTERNS_ENDPOINT}/${id}`, data);
    return response.data;
  },

  // Delete cistern
  delete: async (id: string): Promise<void> => {
    await api.delete(`${CISTERNS_ENDPOINT}/${id}`);
  },

  // Search cisterns by number prefix
  search: async (prefix: string): Promise<RailwayCisternDetailDTO[]> => {
    if (!prefix.trim()) {
      return [];
    }
    const response = await api.get<RailwayCisternDetailDTO[]>(`${CISTERNS_ENDPOINT}/detailed/search?prefix=${encodeURIComponent(prefix)}`);
    return response.data;
  },

  // Get all cistern numbers
  getAllNumbers: async (): Promise<string[]> => {
    const response = await api.get<string[]>(`${CISTERNS_ENDPOINT}/numbers`);
    return response.data;
  },

  // Get all cistern IDs and numbers
  getAllIdAndNumbers: async (): Promise<RailwayCisternIdAndNumberDTO[]> => {
    const response = await api.get<RailwayCisternIdAndNumberDTO[]>(
      `${CISTERNS_ENDPOINT}/id-numbers`
    );
    return response.data;
  },

  // POST /api/railway-cisterns/repairs-filter
  getRepairsFilter: async (
    data: RailwayCisternRepairsFilterRequestDTO = {}
  ): Promise<RailwayCisternRepairsFilterListDTO[]> => {
    const payload = serializeRepairsFilterRequest(data);
    const response = await api.post<RailwayCisternRepairsFilterListDTO[]>(
      `${CISTERNS_ENDPOINT}/repairs-filter`,
      payload
    );
    return response.data.map((row) =>
      normalizeRepairsFilterListItem(row as RailwayCisternRepairsFilterListDTO & Record<string, unknown>)
    );
  },

  // /api/railway-cisterns/detailed
  getAllDetailed: async (): Promise<RailwayCisternDetailDTO[]> => {
    const response = await api.get<RailwayCisternDetailDTO[]>(`${CISTERNS_ENDPOINT}/detailed`);
    return response.data;
  },

  // Advanced filter with pagination
  filterWithPagination: async (filterData: RailwayCisternFilterSortDTO): Promise<FilteredCisternsResponse> => {
    const response = await api.post<FilteredCisternsApiResponse>(`${CISTERNS_ENDPOINT}/filter`, filterData);
    const apiData = response.data as FilteredCisternsApiResponse & {
      Items?: RailwayCisternListDTO[];
      PageNumber?: number;
      TotalCount?: number;
      PageSize?: number;
      TotalPages?: number;
    };

    const items = apiData.items ?? apiData.Items ?? [];

    // Transform API response to match expected format
    return {
      railwayCisterns: Array.isArray(items) ? items : [],
      totalCount: apiData.totalCount ?? apiData.TotalCount ?? 0,
      currentPage: apiData.pageNumber ?? apiData.PageNumber ?? 1,
      pageSize: apiData.pageSize ?? apiData.PageSize ?? filterData.pageSize ?? 10,
      totalPages: apiData.totalPages ?? apiData.TotalPages ?? 1,
    };
  },

  filterDetailsWithPagination: async (
    filterData: RailwayCisternFilterSortDTO
  ): Promise<PaginatedCisternsResponse> => {
    const response = await api.post<PaginatedCisternDetailsApiResponse>(
      `${CISTERNS_ENDPOINT}/filter`,
      filterData
    );
    const apiData = response.data;
    const items = apiData.items ?? apiData.Items ?? [];

    return {
      railwayCisterns: items,
      totalCount: apiData.totalCount ?? apiData.TotalCount ?? items.length,
      currentPage: apiData.pageNumber ?? apiData.PageNumber ?? filterData.page ?? 1,
      pageSize: apiData.pageSize ?? apiData.PageSize ?? filterData.pageSize ?? 10,
      totalPages: apiData.totalPages ?? apiData.TotalPages ?? 1,
    };
  },

  // Filter by saved filter
  filterBySaved: async (filterId: string): Promise<RailwayCisternListDTO[]> => {
    const response = await api.get<RailwayCisternListDTO[]>(`${CISTERNS_ENDPOINT}/filter/saved/${filterId}`);
    return response.data;
  },
};

// Saved filters API
export const savedFiltersApi = {
  // Get all saved filters for current user
  getAll: async (): Promise<SavedFilter[]> => {
    const response = await api.get<SavedFilter[]>('/api/saved-filters');
    return response.data;
  },

  // Get saved filter by ID
  getById: async (id: string): Promise<SavedFilter> => {
    const response = await api.get<SavedFilter>(`/api/saved-filters/${id}`);
    return response.data;
  },

  // Get filters by type
  getByType: async (typeId: string): Promise<SavedFilter[]> => {
    const response = await api.get<SavedFilter[]>(`/api/saved-filters/by-type/${typeId}`);
    return response.data;
  },

  // Create new saved filter
  create: async (data: CreateSavedFilterDTO): Promise<SavedFilter> => {
    const response = await api.post<SavedFilter>('/api/saved-filters', data);
    return response.data;
  },

  // Update saved filter
  update: async (id: string, data: UpdateSavedFilterDTO): Promise<void> => {
    await api.put(`/api/saved-filters/${id}`, data);
  },

  // Delete saved filter
  delete: async (id: string): Promise<void> => {
    await api.delete(`/api/saved-filters/${id}`);
  },
};
