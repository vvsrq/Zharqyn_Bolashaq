import { create } from 'zustand';
import type { Application, ApplicationListItem } from '@/types';

interface ApplicationState {
  currentApplication: Application | null;
  myApplications: ApplicationListItem[];
  setCurrentApplication: (app: Application) => void;
  setMyApplications: (apps: ApplicationListItem[]) => void;
  clearCurrentApplication: () => void;
}

export const useApplicationStore = create<ApplicationState>((set) => ({
  currentApplication: null,
  myApplications: [],

  setCurrentApplication: (app) => set({ currentApplication: app }),
  setMyApplications: (apps) => set({ myApplications: apps }),
  clearCurrentApplication: () => set({ currentApplication: null }),
}));
