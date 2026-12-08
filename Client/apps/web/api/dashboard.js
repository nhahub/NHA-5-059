import { get } from './client';

export function getDashboardStats({ fresh = false } = {}) {
  return get(`/api/dashboard/stats${fresh ? '?fresh=1' : ''}`);
}
