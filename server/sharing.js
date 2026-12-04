import { one, all } from './db.js';

export function friendship(a, b) {
  return one(`SELECT * FROM friendships WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)`, a, b, b, a);
}
export const areFriends = (a, b) => friendship(a, b)?.status === 'accepted';

/** What `ownerId` shares with `viewerId`, or null when they are not friends. */
export function shareFor(ownerId, viewerId) {
  if (!areFriends(ownerId, viewerId)) return null;
  const s = one('SELECT items_mode, outfits_mode FROM share_settings WHERE owner_id = ? AND friend_id = ?', ownerId, viewerId);
  if (s) return s;
  const u = one('SELECT default_items_mode AS items_mode, default_outfits_mode AS outfits_mode FROM users WHERE id = ?', ownerId);
  return u;
}

export function canViewOutfit(viewerId, outfit) {
  if (!outfit) return false;
  if (outfit.user_id === viewerId) return true;
  const s = shareFor(outfit.user_id, viewerId);
  if (!s) return false;
  return s.outfits_mode === 'all' || (s.outfits_mode === 'selected' && !!outfit.shared);
}

/** Items of ownerId that viewerId can browse directly (not counting items seen only inside shared outfits). */
export function browsableItems(viewerId, ownerId) {
  if (viewerId === ownerId) return all('SELECT * FROM items WHERE user_id = ? ORDER BY created_at DESC', ownerId);
  const s = shareFor(ownerId, viewerId);
  if (!s || s.items_mode === 'none') return [];
  if (s.items_mode === 'all') return all('SELECT * FROM items WHERE user_id = ? ORDER BY created_at DESC', ownerId);
  return all('SELECT * FROM items WHERE user_id = ? AND shared = 1 ORDER BY created_at DESC', ownerId);
}

export function canViewItem(viewerId, item) {
  if (!item) return false;
  if (item.user_id === viewerId) return true;
  const s = shareFor(item.user_id, viewerId);
  if (!s) return false;
  if (s.items_mode === 'all' || (s.items_mode === 'selected' && item.shared)) return true;
  // Visible as part of an outfit the friend shares
  if (s.outfits_mode === 'none') return false;
  const outfits = all('SELECT * FROM outfits WHERE user_id = ?', item.user_id);
  return outfits.some(o => canViewOutfit(viewerId, o) && JSON.parse(o.layout).some(l => l.itemId === item.id));
}

/** Items from all friends that viewerId can browse, annotated with owner info. */
export function friendItemsFor(viewerId) {
  const friends = acceptedFriends(viewerId);
  return friends.flatMap(f => browsableItems(viewerId, f.id).map(i => ({ ...i, owner: { id: f.id, name: f.name, handle: f.handle, avatar_color: f.avatar_color } })));
}

export function acceptedFriends(userId) {
  return all(`SELECT u.id, u.name, u.handle, u.avatar_color, u.city FROM friendships f
    JOIN users u ON u.id = CASE WHEN f.requester_id = ? THEN f.addressee_id ELSE f.requester_id END
    WHERE (f.requester_id = ? OR f.addressee_id = ?) AND f.status = 'accepted' ORDER BY u.name`, userId, userId, userId);
}
