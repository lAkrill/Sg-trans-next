// Railway Cistern types based on backend DTOs

import { VesselListDTO } from "./vessels";

export interface RailwayCisternIdAndNumberDTO {
  id: string;
  number: string;
}

export interface RailwayCisternListDTO {
  id: string;
  number: string;
  manufacturerName: string;
  buildDate: string;
  typeName: string;
  modelName: string;
  ownerName: string;
  registrationNumber: string;
  registrationDate: string;
  affiliationValue: string;
}

export interface lastMilageDTO {
  id: string;
  cisternId: string;
  cisternNumber: string;
  milage: number;
  milageNorm: number;
  repairTypeId: string;
  repairDate: string;
}

export interface RailwayCisternStatusDTO {
  id: string;
  name: string;
  updatedAt: string;
  firstName: string;
  lastName: string;
}

export interface BacklightStatusDTO {
  Status: number;
  Color: number;
  Description: string;
}

export interface RailwayCisternDetailDTO {
  id: string;
  number: string;
  manufacturer: {
    id: string;
    name: string;
  };
  buildDate: string;
  tareWeight: number;
  loadCapacity: number;
  length: number;
  axleCount: number;
  volume: number;
  fillingVolume?: number;
  initialTareWeight?: number;
  type: {
    id: string;
    name: string;
  };
  model: {
    id: string;
    name: string;
  };
  commissioningDate?: string;
  serialNumber: string;
  registrationNumber: string;
  registrationDate: string;
  registrar: {
    id: string;
    name: string;
  };
  notes: string;
  owner: {
    id: string;
    name: string;
  };
  techConditions?: string;
  pripiska?: string;
  reRegistrationDate?: string;
  reRegistrationNextDate?: string;
  pressure: number;
  testPressure: number;
  rent?: string;
  affiliation: {
    id: string;
    value: string;
  };
  serviceLifeYears: number;
  extensionServiceLifeDate?: string;
  periodMajorRepair?: string;
  periodPeriodicTest?: string;
  periodIntermediateTest?: string;
  periodDepotRepair?: string;
  periodPPRRepair?: string;
  periodPaintRepair?: string;
  periodDetachRepair?: string;
  planPeriodMajorRepair?: string;
  planPeriodPeriodicTest?: string;
  planPeriodIntermediateTest?: string;
  planPeriodDepotRepair?: string;
  planPeriodPPRRepair?: string;
  dangerClass: number;
  substance: string;
  tareWeight2: number;
  tareWeight3: number;
  createdAt: string;
  updatedAt: string;
  vessels: VesselListDTO[]
  lastMilage: lastMilageDTO;
  railwayCisternStatus: RailwayCisternStatusDTO;
  backlightStatus: BacklightStatusDTO;
}

export interface RailwayCisternRepairsFilterListDTO {
    id: string;
    number: string;
    registrationNumber?: string;
    wagonModelId?: string;
    wagonModelName?: string;
    buildDate?: string;
    commissioningDate?: string;
    serviceLifeYears?:  number;
    periodMajorRepair?: string;
    periodPeriodicTest?: string;
    periodIntermediateTest?: string;
    periodDepotRepair?: string;
    periodPPRRepair?: string;
    periodPaintRepair?: string;
    periodDetachRepair?: string;
    planPeriodMajorRepair?: string;
    planPeriodMajorRepairStatus?: string;
    planPeriodPeriodicTest?: string;
    planPeriodPeriodicTestStatus?: string;
    planPeriodIntermediateTest?: string;
    planPeriodIntermediateTestStatus?: string;
    planPeriodDepotRepair?: string;
    planPeriodDepotRepairStatus?: string;
    planPeriodPPRRepair?: string;
    planPeriodPPRRepairStatus?: string;
    milage?:  number;
    milageNorm?:  number;
    milageRemain?:  number;
    commissioningEndDate?: string;
    extensionServiceLifeDate?: string;
    reRegistrationDate?: string;
    reRegistrationNextDate?: string;
}

export interface RailwayCisternListDTO {
  id: string;
  number: string;
  manufacturerName: string;
  buildDate: string;
  typeName: string;
  modelName: string;
  ownerName: string;
  registrationNumber: string;
  registrationDate: string;
  affiliationValue: string;
  axleCount: number;
  reRegistrationDate?: string;
  reRegistrationNextDate?: string;
}

export interface CreateRailwayCisternDTO {
  number: string;
  manufacturerId: string;
  buildDate: string;
  tareWeight: number;
  loadCapacity: number;
  length: number;
  axleCount: number;
  volume: number;
  fillingVolume?: number;
  initialTareWeight?: number;
  typeId: string;
  modelId?: string;
  commissioningDate?: string;
  serialNumber: string;
  registrationNumber: string;
  registrationDate: string;
  registrarId?: string;
  notes: string;
  ownerId?: string;
  techConditions?: string;
  pripiska?: string;
  reRegistrationDate?: string;
  reRegistrationNextDate?: string;
  pressure: number;
  testPressure: number;
  rent?: string;
  affiliationId: string;
  serviceLifeYears: number;
  extensionServiceLifeDate?: string;
  periodMajorRepair?: string;
  periodPeriodicTest?: string;
  periodIntermediateTest?: string;
  periodDepotRepair?: string;
  periodPPRRepair?: string;
  periodPaintRepair?: string;
  periodDetachRepair?: string;
  dangerClass: number;
  substance: string;
  tareWeight2: number;
  tareWeight3: number;
  railwayCisternStatusId?: string;
}

export interface UpdateRailwayCisternDTO extends CreateRailwayCisternDTO {
  id: string;
}

// Pagination and filtering
export interface CisternsFilter {
  search?: string;
  manufacturerId?: string;
  typeId?: string;
  ownerId?: string;
  affiliationId?: string;
  page?: number;
  pageSize?: number;
}

/** POST /api/railway-cisterns/repairs-filter request body. Во всех `DateRange` поля `from`/`to` — дата `YYYY-MM-DD`. */
export interface RailwayCisternRepairsFilterRequestDTO {
  isAnd?: boolean;
  numbers?: string[];
  wagonModelsNames?: string[];
  buildDate?: DateRange;
  commissioningDate?: DateRange;
  commissioningEndDate?: DateRange;
  periodMajorRepair?: DateRange;
  periodPeriodicTest?: DateRange;
  periodIntermediateTest?: DateRange;
  periodDepotRepair?: DateRange;
  periodPPRRepair?: DateRange;
  /** Все границы диапазонов — строки `YYYY-MM-DD` (как в теле repairs-filter). */
  periodPaintRepair?: DateRange;
  periodDetachRepair?: DateRange;
  planPeriodMajorRepair?: DateRange;
  planPeriodPeriodicTest?: DateRange;
  planPeriodIntermediateTest?: DateRange;
  planPeriodDepotRepair?: DateRange;
  planPeriodPPRRepair?: DateRange;
  /** Включить вагоны-цистерны с просроченными капитальным и деповским ремонтами. */
  isOverdue?: boolean;
  /** Дата запроса `YYYY-MM-DD`. В форму не выводится: подставляется текущая дата при отправке. */
  requestDate?: string;
}

export interface PaginatedCisternsResponse {
  railwayCisterns: RailwayCisternDetailDTO[];
  totalCount: number;
  currentPage: number;
  pageSize: number;
  totalPages: number;
}

export interface FilteredCisternsResponse {
  railwayCisterns: RailwayCisternListDTO[];
  totalCount: number;
  currentPage: number;
  pageSize: number;
  totalPages: number;
}

// Response type from filter API
export interface FilteredCisternsApiResponse {
  items: RailwayCisternListDTO[];
  pageNumber: number;
  totalPages: number;
  totalCount: number;
  pageSize: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

// Advanced filtering types
export interface DateRange {
  from?: string;
  to?: string;
}

export interface NumberRange {
  from?: number;
  to?: number;
}

export interface FilterCriteria {
  numbers?: string[];
  numberPrefix?: string;
  cisternStatusIds?: string[];
  manufacturerIds?: string[];
  buildDate?: DateRange;
  tareWeight?: NumberRange;
  loadCapacity?: NumberRange;
  length?: NumberRange;
  axleCounts?: number[];
  volume?: NumberRange;
  fillingVolume?: NumberRange;
  initialTareWeight?: NumberRange;
  typeIds?: string[];
  modelIds?: string[];
  commissioningDate?: DateRange;
  serialNumbers?: string[];
  registrationNumbers?: string[];
  registrationDate?: DateRange;
  registrarIds?: string[];
  ownerIds?: string[];
  techConditions?: string[];
  prispiski?: string[];
  hasAnyReRegistrationDate?: boolean;
  reRegistrationDate?: DateRange;
  reRegistrationNextDate?: DateRange;
  pressure?: NumberRange;
  testPressure?: NumberRange;
  rents?: string[];
  affiliationIds?: string[];
  serviceLifeYears?: NumberRange;
  /** Расчётный конец срока эксплуатации (extensionServiceLifeDate ?? buildDate + serviceLifeYears) */
  serviceEndDate?: DateRange;
  extensionServiceLifeDate?: DateRange;
  periodMajorRepair?: NumberRange;
  periodPeriodicTest?: NumberRange;
  periodIntermediateTest?: NumberRange;
  periodDepotRepair?: NumberRange;
  periodPPRRepair?: NumberRange;
  dangerClasses?: number[];
  substances?: string[];
  tareWeight2?: NumberRange;
  tareWeight3?: NumberRange;
  createdAt?: DateRange;
  updatedAt?: DateRange;
}

export interface SortCriteria {
  fieldName: string;
  descending: boolean;
}

export interface RailwayCisternFilterSortDTO {
  filters?: FilterCriteria;
  sortFields?: SortCriteria[];
  page?: number;
  pageSize?: number;
}

export interface RailwayCisternFilterSortWithoutPaginationDTO {
  filters?: FilterCriteria;
  sortFields?: SortCriteria[];
}

// Saved filters
export interface FilterType {
  id: string;
  name: string;
}

export interface SavedFilter {
  id: string;
  name: string;
  filters?: FilterCriteria;
  sortFields?: SortCriteria[];
  selectedColumns?: string[];
  userId: string;
  filterTypeId: string;
  filterType: FilterType;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSavedFilterDTO {
  name: string;
  filters?: FilterCriteria;
  sortFields?: SortCriteria[];
  selectedColumns?: string[];
  filterTypeId: string;
}

export type UpdateSavedFilterDTO = CreateSavedFilterDTO;
