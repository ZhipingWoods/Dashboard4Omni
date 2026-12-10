/**
 * Hand-rolled SVG charts — no dependencies, no build step.
 * Everything returns markup strings so the renderers stay declarative, and every
 * chart animates from zero on mount via the [data-w] / --w convention.
 */

/** Horizontal ranked bars — the closest thing to the reference leaderboard. */
export function barRows(items, opts) {
  const o = opts || {};
  const color = o.color || "var(--ink)";
  const digits = o.digits == null ? 1 : o.digits;
  const max = Math.max.apply(null, items.map(function (i) { return i.value || 0; })) || 1;
  const min = Math.min.apply(null, items.map(function (i) { return i.value || 0; }));
  /* absolute 0→max by default: a bar's length has to mean the score itself.
     cluster-relative scaling makes 88.4 and 85.1 look identical. */
  const lo = o.zeroBased === false ? Math.max(0, min - (max - min) * 0.35) : 0;
  const span = max - lo || 1;
  return (
    '<ol class="bar-rows">' +
    items
      .map(function (it, i) {
        const w = Math.max(0.015, (it.value - lo) / span);
        return (
          '<li class="bar-row" style="--bench:' + color + '">' +
          '<span class="bar-row__rank">' + (i + 1) + "</span>" +
          '<span class="bar-row__name" title="' + esc(it.label) + '">' + esc(it.label) + "</span>" +
          '<span class="bar-row__track"><span class="bar-row__fill" data-w="' + (w * 100).toFixed(2) + '" style="width:0"></span></span>' +
          '<span class="bar-row__val">' + Number(it.value).toFixed(digits) + "</span>" +
          "</li>"
        );
      })
      .join("") +
    "</ol>"
  );
}

/** Radar of one model's task profile (used in the expanded row). */
export function radar(series, axes, opts) {
  const o = opts || {};
  const cx = 130, cy = 118, r = 84;
  const n = axes.length;
  const point = function (i, v) {
    const a = (Math.PI * 2 * i) / n - Math.PI / 2;
    const rr = (r * Math.max(0, Math.min(1, v))) / 100;
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
  };
  const rings = [25, 50, 75, 100]
    .map(function (pct) {
      const pts = axes.map(function (_, i) { return point(i, pct).map(function (v) { return v.toFixed(1); }).join(","); }).join(" ");
      return '<polygon class="radar__ring" points="' + pts + '"/>';
    })
    .join("");
  const spokes = axes
    .map(function (_, i) {
      const p = point(i, 100);
      return '<line class="radar__spoke" x1="' + cx + '" y1="' + cy + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) + '"/>';
    })
    .join("");
  const shapes = series
    .map(function (s) {
      const pts = s.values.map(function (v, i) { return point(i, v).map(function (x) { return x.toFixed(1); }).join(","); }).join(" ");
      return '<polygon class="radar__area" points="' + pts + '" style="--c:' + s.color + '"/>';
    })
    .join("");
  const labels = axes
    .map(function (label, i) {
      const p = point(i, 118);
      const anchor = Math.abs(p[0] - cx) < 12 ? "middle" : p[0] > cx ? "start" : "end";
      return '<text class="radar__label" x="' + p[0].toFixed(1) + '" y="' + (p[1] + 3).toFixed(1) + '" text-anchor="' + anchor + '">' + esc(label) + "</text>";
    })
    .join("");
  return (
    '<svg class="radar" viewBox="0 0 260 236" role="img" aria-label="' + esc(o.aria || "能力雷达图") + '">' +
    rings + spokes + shapes + labels + "</svg>" +
    (series.length > 1
      ? '<ul class="radar__legend">' + series.map(function (s) {
          return '<li><span class="radar__swatch" style="--c:' + s.color + '"></span>' + esc(s.label) + "</li>";
        }).join("") + "</ul>"
      : "")
  );
}

/** Donut for a share split (open vs closed licences, modality mix…). */
export function donut(parts, opts) {
  const o = opts || {};
  const total = parts.reduce(function (n, p) { return n + p.value; }, 0) || 1;
  const R = 52, C = 2 * Math.PI * R;
  let offset = 0;
  const arcs = parts
    .map(function (p) {
      const frac = p.value / total;
      const dash = (frac * C).toFixed(2);
      const seg =
        '<circle class="donut__seg" r="' + R + '" cx="70" cy="70" fill="none" stroke-width="20"' +
        ' stroke="' + p.color + '" stroke-dasharray="' + dash + " " + (C - Number(dash)).toFixed(2) + '"' +
        ' stroke-dashoffset="' + (-offset).toFixed(2) + '" transform="rotate(-90 70 70)"/>';
      offset += frac * C;
      return seg;
    })
    .join("");
  const legend = parts
    .map(function (p) {
      return '<li><span class="donut__swatch" style="background:' + p.color + '"></span>' +
        esc(p.label) + ' <b>' + p.value + "</b></li>";
    })
    .join("");
  return (
    '<div class="donut">' +
    '<svg viewBox="0 0 140 140" role="img" aria-label="' + esc(o.aria || "占比环图") + '">' +
    '<circle r="' + R + '" cx="70" cy="70" fill="none" stroke="var(--mist)" stroke-width="20"/>' + arcs +
    '<text class="donut__total" x="70" y="66" text-anchor="middle">' + total + "</text>" +
    '<text class="donut__unit" x="70" y="86" text-anchor="middle">' + esc(o.unit || "项") + "</text></svg>" +
    '<ul class="donut__legend">' + legend + "</ul></div>"
  );
}

/**
 * Pseudo-3D (isometric) grouped bars: three faces per bar so the volume reads as a
 * solid, used once on the page for the modality-ablation comparison.
 */
export function iso3d(groups, opts) {
  const o = opts || {};
  const digits = o.digits == null ? 1 : o.digits;
  const dp = 10;                       // depth offset in px
  const barW = 26, gap = 20, groupGap = 40;
  const maxV = o.max || 100;
  const height = 150;
  const all = groups.reduce(function (n, g) { return n + g.values.length; }, 0);
  const width = all * (barW + gap) + (groups.length - 1) * groupGap + 40;
  let x = 20;
  let solids = "";
  let labels = "";
  let axis = "";
  groups.forEach(function (g, gi) {
    const startX = x;
    g.values.forEach(function (v, vi) {
      if (v === null || v === undefined || !isFinite(v)) { x += barW + gap; return; }
      const h = Math.max(2, (v / maxV) * height);
      const yTop = 20 + height - h;
      const color = g.colors[vi] || g.colors[0];
      /* front face */
      solids += '<rect x="' + x + '" y="' + yTop.toFixed(1) + '" width="' + barW + '" height="' + h.toFixed(1) + '" fill="' + color + '"/>';
      /* top face */
      solids += '<polygon points="' + x + "," + yTop.toFixed(1) + " " + (x + dp) + "," + (yTop - dp).toFixed(1) + " " +
        (x + barW + dp) + "," + (yTop - dp).toFixed(1) + " " + (x + barW) + "," + yTop.toFixed(1) + '" fill="' + color + '" opacity="0.78"/>';
      /* side face */
      solids += '<polygon points="' + (x + barW) + "," + yTop.toFixed(1) + " " + (x + barW + dp) + "," + (yTop - dp).toFixed(1) + " " +
        (x + barW + dp) + "," + (yTop - dp + h).toFixed(1) + " " + (x + barW) + "," + (yTop + h).toFixed(1) + '" fill="' + color + '" opacity="0.58"/>';
      /* value */
      if (v != null) {
        labels += '<text class="iso__val" x="' + (x + barW / 2 + 4) + '" y="' + (yTop - dp - 6).toFixed(1) + '" text-anchor="middle">' + Number(v).toFixed(digits) + "</text>";
      }
      x += barW + gap;
    });
    labels += '<text class="iso__group" x="' + (startX + ((g.values.length * (barW + gap)) - gap) / 2 + 4) + '" y="' + (20 + height + 30) + '" text-anchor="middle">' + esc(g.label) + "</text>";
    x += groupGap;
  });
  axis += '<line class="iso__axis" x1="18" y1="' + (20 + height) + '" x2="' + (width - 10) + '" y2="' + (20 + height) + '"/>';
  const legend = (o.legend || [])
    .map(function (l) { return '<li><span class="donut__swatch" style="background:' + l.color + '"></span>' + esc(l.label) + "</li>"; })
    .join("");
  return (
    '<div class="iso">' +
    '<svg viewBox="0 0 ' + width + " " + (height + 70) + '" role="img" aria-label="' + esc(o.aria || "三维柱状图") + '">' +
    axis + solids + labels + "</svg>" +
    (legend ? '<ul class="donut__legend">' + legend + "</ul>" : "") +
    "</div>"
  );
}

function esc(v) {
  return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}
