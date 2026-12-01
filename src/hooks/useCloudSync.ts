import { useSyncExternalStore } from 'react';
import { cloudSyncService } from '../services/CloudSyncService';

export function useCloudSync() {
  const state = useSyncExternalStore(
    cloudSyncService.subscribe,
    cloudSyncService.getState,
    cloudSyncService.getState,
  );

  return {
    ...state,
    register: cloudSyncService.register.bind(cloudSyncService),
    login: cloudSyncService.login.bind(cloudSyncService),
    logout: cloudSyncService.logout.bind(cloudSyncService),
    syncNow: cloudSyncService.syncNow.bind(cloudSyncService),
  };
}
