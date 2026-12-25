/* The typesetter: puts words on lines, around whatever is in the way.
   Pure functions, no DOM. Lengths in px; word widths are in em. */

const LEAD = 1.09; // an l under a y touches it below 1.08
const LOOSEST = 0.34; // em added to a word space before a line is left ragged
const NARROWEST = 3.4; // em; a gap thinner than this is left empty

/* What part of a line does this shape block? Returns [left, right] or null. */
export function blocked(shape, top, bottom, pad) {
  const y0 = (top - pad * 0.4 - shape.y) / shape.h;
  const y1 = (bottom + pad * 0.4 - shape.y) / shape.h;
  if (y1 <= 0 || y0 >= 1) return null;
  if (!shape.rows) return [shape.x - pad, shape.x + shape.w + pad];
  const n = shape.rows.length;
  const from = Math.max(0, Math.floor(y0 * n));
  const to = Math.min(n - 1, Math.ceil(y1 * n) - 1);
  let left = 1;
  let right = 0;
  for (let i = from; i <= to; i++) {
    left = Math.min(left, shape.rows[i][0]);
    right = Math.max(right, shape.rows[i][1]);
  }
  return left >= right ? null : [shape.x + left * shape.w - pad, shape.x + right * shape.w + pad];
}

function gaps(shapes, top, bottom, width, pad) {
  let open = [[0, width]];
  for (const shape of shapes) {
    const block = blocked(shape, top, bottom, pad);
    if (!block) continue;
    open = open.flatMap(([a, b]) => {
      if (block[1] <= a || block[0] >= b) return [[a, b]];
      return [[a, block[0]], [block[1], b]].filter(([c, d]) => d - c > 0);
    });
  }
  return open;
}

/* Set the words at one size. Returns null if they don't fit the height. */
export function set(words, space, size, shapes, width, height, leading = LEAD) {
  const lead = size * leading;
  let loose = 0;
  const places = [];
  let next = 0;
  let top = 0;
  for (let line = 0; next < words.length; line++) {
    top = line * lead;
    if (top + lead > height + 0.5 || line > 400) return null;
    for (const [a, b] of gaps(shapes, top, top + lead, width, size * 0.26)) {
      const room = b - a;
      if (room < NARROWEST * size && room < width) continue;
      const first = next;
      let used = 0;
      while (next < words.length) {
        const add = words[next] * size + (next > first ? space * size : 0);
        if (used + add > room) break;
        used += add;
        next++;
      }
      const count = next - first;
      if (!count) continue;
      const each = count > 1 && next < words.length ? (room - used) / (count - 1) : 0;
      const stretch = each < size * LOOSEST ? each : 0;
      loose += (each / size) ** 2;
      let x = a;
      for (let i = first; i < next; i++) {
        places[i] = { x, y: top };
        x += words[i] * size + space * size + stretch;
      }
    }
  }
  return { places, size, lead, leading, loose, bottom: top + lead };
}

/* The largest size at which everything fits, or a touch smaller if the lines
   come out more even. Height left over goes between the lines. */
export function fit(words, space, shapes, width, height, min, max) {
  let low = min;
  let high = max;
  let best = set(words, space, max, shapes, width, height);
  if (!best) {
    best = set(words, space, min, shapes, width, height);
    for (let i = 0; i < 9 && best; i++) {
      const mid = (low + high) / 2;
      const tried = set(words, space, mid, shapes, width, height);
      if (tried) { best = tried; low = mid; } else high = mid;
    }
  }
  if (!best) return null;
  const cost = (r) => r.loose + 9 * (1 - r.size / top);
  const top = best.size;
  for (let k = 1; k <= 8; k++) {
    const tried = set(words, space, top * (1 - k * 0.01), shapes, width, height);
    if (tried && cost(tried) < cost(best)) best = tried;
  }
  for (const leading of [1.16, 1.14, 1.12, 1.1]) {
    const tried = set(words, space, best.size, shapes, width, height, leading);
    if (tried && tried.loose <= best.loose + 0.15) return tried;
  }
  return best;
}
