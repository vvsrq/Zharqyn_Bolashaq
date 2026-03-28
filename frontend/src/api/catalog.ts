import { api } from './client';
import type {
  University,
  Program,
  CatalogFilters,
  PaginatedResponse,
} from '@/types';

export const catalogApi = {
  getRegions() {
    return api.get<string[]>('/catalog/regions');
  },

  getUniversities(region?: string) {
    return api.get<University[]>('/catalog/universities', {
      params: region ? { region } : undefined,
    });
  },

  getPrograms(params?: {
    search?: string;
    region?: string;
    entProfile?: string;
    minScore?: number;
    page?: number;
    limit?: number;
  }) {
    return api.get<PaginatedResponse<Program>>('/catalog/programs', { params });
  },

  getProgramById(id: string) {
    return api.get<Program>(`/catalog/programs/${id}`);
  },

  getFilters() {
    return api.get<CatalogFilters>('/catalog/filters');
  },
};
