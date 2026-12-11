import {
  CATEGORIES,
  CONDITIONS,
  getFilterOptions as getRemoteFilterOptions,
  getListingById as getRemoteListingById,
  searchListings as searchRemoteListings,
} from '@bikia/catalog/listings';
import { listingCategoryName } from './categories';

function baseCategories() {
  return CATEGORIES.map((id) => ({ id, name: listingCategoryName(id) }));
}

export async function getFilterOptions() {
  const remote = await getRemoteFilterOptions();
  const categories = [...(remote.categories ?? [])];
  const conditions = [];
  const seenCond = new Set();

  for (const raw of [...(remote.conditions ?? []), ...CONDITIONS]) {
    const norm = String(raw ?? '').trim();
    const key = norm.toLowerCase();
    if (!key || seenCond.has(key)) continue;
    seenCond.add(key);
    conditions.push(CONDITIONS.includes(key) ? key : norm);
  }

  for (const base of baseCategories()) {
    const baseName = String(base.name ?? '')
      .trim()
      .toLowerCase();
    const exists = categories.some(
      (c) =>
        c.id === base.id ||
        String(c.name ?? '')
          .trim()
          .toLowerCase() === baseName,
    );
    if (!exists) categories.push(base);
  }

  return { ...remote, categories, conditions };
}

export async function searchListings(filters = {}) {
  return searchRemoteListings(filters);
}

export async function getListingById(id) {
  return getRemoteListingById(id);
}
