import { ActivityLog } from '../models/ActivityLog.js';

export async function recordActivity({ actor, action, resource, targetId = '', summary }) {
  try {
    await ActivityLog.create({
      actorName: actor?.name || 'System Admin',
      actorEmail: actor?.email || 'system@adminhub.io',
      action,
      resource,
      targetId: targetId ? String(targetId) : '',
      summary,
    });
  } catch (err) {
    console.warn('[ActivityLog] Failed to record activity:', err.message);
  }
}

export function parseListQuery(query, allowedSortFields = ['createdAt'], defaultSort = 'createdAt') {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 10));
  const skip = (page - 1) * limit;

  const sortBy = allowedSortFields.includes(query.sortBy) ? query.sortBy : defaultSort;
  const sortOrder = query.sortOrder === 'asc' ? 1 : -1;
  const sort = { [sortBy]: sortOrder };

  return { page, limit, skip, sort, sortBy, sortOrder: sortOrder === 1 ? 'asc' : 'desc' };
}

export function buildSearchRegex(search) {
  if (!search || typeof search !== 'string') return null;
  const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return escaped ? new RegExp(escaped, 'i') : null;
}
