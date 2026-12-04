// Creates demo accounts with closets, looks, plans and wear history.
// Usage: npm run seed   (safe to re-run: it replaces the demo accounts only)
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { db, one, run, UPLOAD_DIR } from './db.js';
import { garmentSVG } from './garments.js';

const PASSWORD = 'closet123';
const day = off => new Date(Date.now() + off * 864e5).toISOString().slice(0, 10);
let rnd = 42; const rand = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;

function user(name, handle, email, city, lat, lon, color, modes = ['selected', 'selected']) {
  const old = one('SELECT id FROM users WHERE email = ?', email);
  if (old) run('DELETE FROM users WHERE id = ?', old.id);
  const info = run('INSERT INTO users (name, handle, email, password_hash, city, lat, lon, avatar_color, default_items_mode, default_outfits_mode) VALUES (?,?,?,?,?,?,?,?,?,?)',
    name, handle, email, bcrypt.hashSync(PASSWORD, 10), city, lat, lon, color, ...modes);
  return Number(info.lastInsertRowid);
}
function item(uid, [name, type, color, season, brand, price, shared = 0]) {
  const file = crypto.randomUUID() + '.svg';
  fs.writeFileSync(path.join(UPLOAD_DIR, file), garmentSVG(type, color));
  return Number(run('INSERT INTO items (user_id, name, type, color, season, brand, price, image, shared, created_at) VALUES (?,?,?,?,?,?,?,?,?, ?)',
    uid, name, type, color, season, brand, price, file, shared, `${day(-120 + Math.floor(rand() * 30))} 10:00:00`).lastInsertRowid);
}
const POS = { outerwear: [8, 6, 40], top: [30, 4, 38], dress: [30, 4, 40], bottom: [32, 40, 34], shoes: [60, 70, 26], bag: [68, 34, 24], accessory: [64, 4, 22] };
function outfit(uid, name, occasion, ids, shared = 0) {
  const layout = ids.map((id, z) => { const t = one('SELECT type FROM items WHERE id = ?', id).type; const [x, y, w] = POS[t]; return { itemId: id, x, y, w, z, r: 0 }; });
  return Number(run('INSERT INTO outfits (user_id, name, occasion, layout, shared) VALUES (?,?,?,?,?)', uid, name, occasion, JSON.stringify(layout), shared).lastInsertRowid);
}

db.exec('BEGIN');
const maya = user('Maya Perera', 'maya', 'maya@hangr.demo', 'London, England, United Kingdom', 51.5085, -0.1257, '#ff2e93');
const zayn = user('Zayn Ahmed', 'zayn', 'zayn@hangr.demo', 'Colombo, Western Province, Sri Lanka', 6.9319, 79.8478, '#a855f7', ['selected', 'all']);
const lena = user('Lena Fischer', 'lena', 'lena@hangr.demo', 'Berlin, Germany', 52.5244, 13.4105, '#c026d3', ['all', 'all']);

const M = [
  ['White oxford shirt', 'top', 'white', 'all', 'Uniqlo', 35], ['Breton stripe tee', 'top', 'navy', 'spring', 'Saint James', 70], ['Cream cable knit', 'top', 'cream', 'winter', 'COS', 89],
  ['Rust linen blouse', 'top', 'orange', 'summer', 'Arket', 55], ['Black turtleneck', 'top', 'black', 'autumn', 'Uniqlo', 30], ['Sage silk cami', 'top', 'green', 'summer', 'Reformation', 98],
  ['Straight leg jeans', 'bottom', 'denim', 'all', "Levi's", 110], ['Black tailored trousers', 'bottom', 'black', 'all', 'Zara', 50], ['Beige wide trousers', 'bottom', 'beige', 'spring', 'Mango', 60],
  ['Pleated midi skirt', 'bottom', 'burgundy', 'autumn', '& Other Stories', 75], ['Floral wrap dress', 'dress', 'multicolor', 'summer', 'Rixo', 220], ['Little black dress', 'dress', 'black', 'all', 'Zara', 70],
  ['Camel wool coat', 'outerwear', 'brown', 'winter', 'Max Mara', 450], ['Denim jacket', 'outerwear', 'denim', 'spring', "Levi's", 90], ['Olive trench', 'outerwear', 'olive', 'autumn', 'Burberry', 600],
  ['White sneakers', 'shoes', 'white', 'all', 'Veja', 120], ['Black ankle boots', 'shoes', 'black', 'winter', 'Dr. Martens', 170], ['Tan sandals', 'shoes', 'brown', 'summer', 'Birkenstock', 90],
  ['Leather tote', 'bag', 'brown', 'all', 'Cuyana', 200], ['Red crossbody', 'bag', 'red', 'all', 'Polène', 320], ['Navy wool beanie', 'accessory', 'navy', 'winter', 'Acne Studios', 60],
  ['Yellow silk scarf', 'accessory', 'yellow', 'spring', null, 40],
].map(i => item(maya, i));
const Z = [
  ['Washed black tee', 'top', 'black', 'all', 'Uniqlo', 20, 1], ['Lavender knit polo', 'top', 'lavender', 'spring', 'COS', 75, 1], ['Teal camp-collar shirt', 'top', 'teal', 'summer', 'Our Legacy', 160, 1],
  ['Grey hoodie', 'top', 'grey', 'autumn', 'Champion', 60, 0], ['Navy chinos', 'bottom', 'navy', 'all', 'J.Crew', 70, 1], ['Light wash jeans', 'bottom', 'light blue', 'spring', "Levi's", 90, 1],
  ['Varsity jacket', 'outerwear', 'burgundy', 'autumn', 'Golden Bear', 380, 1], ['Mustard puffer', 'outerwear', 'mustard', 'winter', 'The North Face', 280, 0], ['Suede loafers', 'shoes', 'brown', 'all', 'G.H. Bass', 150, 1],
  ['Retro runners', 'shoes', 'grey', 'all', 'New Balance', 110, 1], ['Canvas messenger', 'bag', 'olive', 'all', 'Filson', 180, 1], ['Bucket hat', 'accessory', 'beige', 'summer', 'Stüssy', 45, 1],
].map(i => item(zayn, i));
const L = [
  ['Pink oversized blazer', 'outerwear', 'pink', 'spring', 'Ganni', 300], ['Purple slip dress', 'dress', 'purple', 'summer', 'Réalisation', 180], ['Lavender cardigan', 'top', 'lavender', 'autumn', 'Ganni', 150],
  ['Silver ballet flats', 'shoes', 'grey', 'all', 'Repetto', 250], ['White poplin shirt', 'top', 'white', 'all', 'COS', 65],
].map(i => item(lena, i));

const mo = [
  outfit(maya, 'Weekend in denim', 'Casual', [M[1], M[6], M[15], M[18]], 1),
  outfit(maya, 'Boardroom ready', 'Work', [M[0], M[7], M[16], M[12], M[18]]),
  outfit(maya, 'Sunday brunch', 'Brunch', [M[10], M[13], M[17], M[21]], 1),
  outfit(maya, 'Gallery evening', 'Evening', [M[4], M[9], M[16], M[19]]),
  outfit(maya, 'Cosy errands', 'Casual', [M[2], M[6], M[15], M[20], M[12]]),
];
const zo = [
  outfit(zayn, 'Colombo Friday', 'Casual', [Z[2], Z[5], Z[9], Z[11]], 1),
  outfit(zayn, 'Dinner with the crew', 'Evening', [Z[0], Z[4], Z[8], Z[6]], 1),
];
outfit(lena, 'Pastel spring', 'Brunch', [L[0], L[4], L[3]], 1);

// Wear history over the last ~90 days: favour some outfits so insights have a story.
const weights = [5, 4, 2, 1, 3];
for (let d = -88; d <= -1; d++) {
  if (rand() < 0.3) continue;
  let pick = rand() * weights.reduce((a, b) => a + b), k = 0;
  while ((pick -= weights[k]) > 0) k++;
  const o = one('SELECT layout FROM outfits WHERE id = ?', mo[k]);
  for (const l of JSON.parse(o.layout)) run('INSERT INTO wears (user_id, item_id, outfit_id, date) VALUES (?,?,?,?)', maya, l.itemId, mo[k], day(d));
}
for (let d = -40; d <= -1; d += 3) for (const id of [Z[0], Z[4], Z[8]]) run('INSERT INTO wears (user_id, item_id, outfit_id, date) VALUES (?,?,?,?)', zayn, id, zo[1], day(d));

// Upcoming plans and a trip
const trip = Number(run('INSERT INTO trips (user_id, name, destination, lat, lon, start_date, end_date) VALUES (?,?,?,?,?,?,?)', maya, 'Lisbon long weekend', 'Lisbon, Portugal', 38.7167, -9.1333, day(9), day(11)).lastInsertRowid);
run('INSERT INTO plans (user_id, outfit_id, date, occasion) VALUES (?,?,?,?)', maya, mo[1], day(1), 'Client meeting');
run('INSERT INTO plans (user_id, outfit_id, date, occasion) VALUES (?,?,?,?)', maya, mo[3], day(3), 'Gallery opening');
run('INSERT INTO plans (user_id, outfit_id, date, occasion, trip_id) VALUES (?,?,?,?,?)', maya, mo[0], day(9), 'Exploring Alfama', trip);
run('INSERT INTO plans (user_id, outfit_id, date, occasion, trip_id) VALUES (?,?,?,?,?)', maya, mo[2], day(10), 'Brunch by the river', trip);

// Friendships: Maya & Zayn are friends; Lena has asked Maya.
run(`INSERT INTO friendships (requester_id, addressee_id, status) VALUES (?,?, 'accepted')`, maya, zayn);
run(`INSERT INTO friendships (requester_id, addressee_id, status) VALUES (?,?, 'pending')`, lena, maya);
run(`INSERT INTO share_settings (owner_id, friend_id, items_mode, outfits_mode) VALUES (?,?, 'all', 'selected')`, maya, zayn);
db.exec('COMMIT');

console.log(`Seeded demo accounts (password "${PASSWORD}"):\n  maya@hangr.demo  (main demo: 22 items, 5 looks, plans, a trip)\n  zayn@hangr.demo  (Maya's friend)\n  lena@hangr.demo  (sent Maya a friend request)`);
