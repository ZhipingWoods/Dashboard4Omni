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
    /* v is a 0–100 score; labels sit just outside the rim at 118 */
    const rr = (r * Math.max(0, Math.min(120, v))) / 100;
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
    '<svg class="radar" viewBox="0 0 260 236" role="img" aria-label="' + esc(o.aria || "Skill radar") + '">' +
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
    '<svg viewBox="0 0 140 140" role="img" aria-label="' + esc(o.aria || "Share donut") + '">' +
    '<circle r="' + R + '" cx="70" cy="70" fill="none" stroke="var(--mist)" stroke-width="20"/>' + arcs +
    '<text class="donut__total" x="70" y="66" text-anchor="middle">' + total + "</text>" +
    '<text class="donut__unit" x="70" y="86" text-anchor="middle">' + esc(o.unit || "") + "</text></svg>" +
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
    '<svg viewBox="0 0 ' + width + " " + (height + 70) + '" role="img" aria-label="' + esc(o.aria || "3D bar chart") + '">' +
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

/** Radial progress ring — the reference's "activation 46.2%" artifact. */
export function ring(value, opts) {
  const o = opts || {};
  const pct = Math.max(0, Math.min(100, value));
  const R = 30, C = 2 * Math.PI * R;
  const dash = ((pct / 100) * C).toFixed(2);
  return (
    '<svg class="ring" viewBox="0 0 80 80" role="img" aria-label="' + esc(o.aria || String(pct)) + '">' +
    '<circle class="ring__track" cx="40" cy="40" r="' + R + '" fill="none" stroke-width="7"/>' +
    '<circle class="ring__fill" cx="40" cy="40" r="' + R + '" fill="none" stroke-width="7" ' +
    'stroke-dasharray="' + dash + " " + (C - Number(dash)).toFixed(2) + '" ' +
    'stroke-linecap="round" transform="rotate(-90 40 40)" ' +
    'style="--dash:' + dash + ';--full:' + C.toFixed(2) + '"/>' +
    '<text class="ring__val" x="40" y="45" text-anchor="middle">' + (o.label != null ? o.label : pct.toFixed(1)) + "</text>" +
    "</svg>"
  );
}

/**
 * A gestural line, not a chart: no axes, no gridlines — the reference's
 * "activation over Aug–Nov" strip. Used for the rank→score curve.
 */
export function curve(values, opts) {
  const o = opts || {};
  const w = o.width || 260, h = o.height || 64, pad = 6;
  const max = Math.max.apply(null, values), min = Math.min.apply(null, values);
  const span = max - min || 1;
  const pts = values.map(function (v, i) {
    const x = pad + (i / Math.max(1, values.length - 1)) * (w - pad * 2);
    const y = h - pad - ((v - min) / span) * (h - pad * 2);
    return [x, y];
  });
  const d = pts.map(function (p, i) { return (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join(" ");
  const last = pts[pts.length - 1] || [w - pad, h / 2];
  const first = pts[0] || [pad, h / 2];
  return (
    '<svg class="curve" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none" role="img" aria-label="' + esc(o.aria || "Score curve") + '">' +
    '<path class="curve__area" d="' + d + " L" + last[0].toFixed(1) + " " + h + " L" + first[0].toFixed(1) + " " + h + ' Z"/>' +
    '<path class="curve__line" d="' + d + '"/>' +
    '<circle class="curve__dot" cx="' + first[0].toFixed(1) + '" cy="' + first[1].toFixed(1) + '" r="3"/>' +
    "</svg>"
  );
}

/** Score histogram — how crowded the board is at each level. */
export function histogram(values, opts) {
  const o = opts || {};
  const bins = o.bins || 10;
  const digits = o.digits == null ? 1 : o.digits;
  const max = Math.max.apply(null, values), min = Math.min.apply(null, values);
  const span = max - min || 1;
  const counts = new Array(bins).fill(0);
  values.forEach(function (v) {
    const i = Math.min(bins - 1, Math.floor(((v - min) / span) * bins));
    counts[i] += 1;
  });
  const top = Math.max.apply(null, counts) || 1;
  const bars = counts
    .map(function (c, i) {
      const hpct = (c / top) * 100;
      const lo = min + (span * i) / bins;
      const hi = min + (span * (i + 1)) / bins;
      return '<span class="hist__bar" data-h="' + hpct.toFixed(1) + '" style="height:0" title="' +
        lo.toFixed(digits) + "–" + hi.toFixed(digits) + ": " + c + " " + esc(o.unit || "") + '"></span>';
    })
    .join("");
  return (
    '<figure class="hist">' + '<div class="hist__plot">' + bars + "</div>" +
    '<figcaption class="hist__cap"><span>' + min.toFixed(digits) + "</span><span>" + o.unit + "</span><span>" + max.toFixed(digits) + "</span></figcaption>" +
    "</figure>"
  );
}

/**
 * Dot matrix: models × boards coverage. One dot per cell, filled when the model
 * appears on that board — the only honest way to show a sparse 160×8 matrix.
 */
export function dotMatrix(rows, cols, has, opts) {
  const o = opts || {};
  /* built at 1 user unit = 1 px and rendered at that size (width/height attrs),
     so labels never get scaled up by CSS on wide screens */
  const cell = o.cell || 26;
  const rowH = o.rowH || cell;
  const labelW = o.labelW || 280;
  const headH = o.headH || 86;
  const w = labelW + cols.length * cell + 8;
  const svgW = w + (o.headOverflow == null ? 72 : o.headOverflow); /* room for the last rotated header */
  const h = headH + rows.length * rowH + 6;
  let heads = "";
  cols.forEach(function (c, i) {
    const cx = labelW + i * cell + cell / 2;
    heads += '<line class="dm__col" x1="' + cx + '" y1="' + (headH - 4) + '" x2="' + cx + '" y2="' + (h - 4) + '"/>' +
      '<g transform="translate(' + (cx - 2) + " " + (headH - 12) + ') rotate(-38)">' +
      '<text class="dm__head" x="0" y="0" text-anchor="start" style="--c:' + c.color + '">' + esc(c.short) + "</text></g>";
  });
  let body = "";
  rows.forEach(function (r, ri) {
    const y = headH + ri * rowH + rowH / 2;
    const full = r.full || r.name;
    let count = 0;
    let dots = "";
    cols.forEach(function (c, ci) {
      const on = has(r, c);
      if (on) count++;
      dots += '<circle class="dm__dot' + (on ? " is-on" : "") + '" cx="' + (labelW + ci * cell + cell / 2) + '" cy="' + y + '" r="' + (on ? 6 : 3.5) + '"' +
        (on ? ' style="--c:' + c.color + '"' : "") + "><title>" + esc(full + " · " + c.short + (on ? " ✓" : " —")) + "</title></circle>";
    });
    body += '<g class="dm__row-hit" data-name="' + esc(full) + '">' +
      '<rect class="dm__hit" x="0" y="' + (y - rowH / 2) + '" width="' + w + '" height="' + rowH + '" rx="8"/>' +
      '<text class="dm__label" x="10" y="' + (y + 4) + '">' + esc(r.name) + "</text>" +
      '<text class="dm__count" x="' + (labelW - 14) + '" y="' + (y + 4) + '" text-anchor="end">' + count + "</text>" +
      dots + "</g>";
  });
  return '<svg class="dot-matrix" width="' + svgW + '" height="' + h + '" viewBox="0 0 ' + svgW + " " + h + '" role="img" aria-label="' + esc(o.aria || "Model × board coverage matrix") + '">' +
    heads + body + "</svg>";
}

/**
 * Dumbbell: one row per model, a dot per input condition, joined by a rail that
 * shows exactly how far the score falls when a modality is removed. Reads in one
 * pass where an isometric 3-D chart needs legend + squinting.
 */
export function dumbbell(rows, opts) {
  const o = opts || {};
  const digits = o.digits == null ? 1 : o.digits;
  const max = o.max || 100;
  const labelW = o.labelW || 184;
  const rowH = 34;
  const w = o.width || 720;
  const h = rows.length * rowH + 34;
  const plotW = w - labelW - 46;
  const x = function (v) { return labelW + (Math.max(0, Math.min(max, v)) / max) * plotW; };
  const colors = o.colors || ["var(--bench-1)", "var(--bench-2)", "var(--bench-3)"];

  let grid = "";
  [0, 25, 50, 75, 100].forEach(function (t) {
    grid += '<line class="db__grid" x1="' + x(t) + '" y1="12" x2="' + x(t) + '" y2="' + (h - 22) + '"/>' +
      '<text class="db__tick" x="' + x(t) + '" y="' + (h - 6) + '" text-anchor="middle">' + t + "</text>";
  });

  const body = rows
    .map(function (r, i) {
      const y = 26 + i * rowH;
      const vs = r.values.map(function (v) { return (v == null ? null : v); });
      const present = vs.filter(function (v) { return typeof v === "number"; });
      if (!present.length) return "";
      const lo = Math.min.apply(null, present), hi = Math.max.apply(null, present);
      let rail = '<line class="db__rail" x1="' + x(lo).toFixed(1) + '" y1="' + y + '" x2="' + x(hi).toFixed(1) + '" y2="' + y + '"/>';
      let dots = vs.map(function (v, ci) {
        if (typeof v !== "number") return "";
        return '<circle class="db__dot" cx="' + x(v).toFixed(1) + '" cy="' + y + '" r="5.5" fill="' + colors[ci] + '">' +
          "<title>" + esc(r.label) + " · " + esc((o.legend || [])[ci] ? o.legend[ci].label : "") + " " + v.toFixed(digits) + "</title></circle>";
      }).join("");
      /* label only the extremes, plus anything that clears its neighbour by 4+ points,
         so close scores never print on top of each other */
      const labelled = [];
      let lastX = -Infinity;
      vs.map(function (v, ci) { return { v: v, ci: ci }; })
        .filter(function (d) { return typeof d.v === "number"; })
        .sort(function (a, b) { return a.v - b.v; })
        .forEach(function (d) {
          const px = x(d.v);
          const isEdge = d.v === lo || d.v === hi;
          if (isEdge || px - lastX > 30) { labelled.push({ v: d.v, ci: d.ci, edge: isEdge }); lastX = px; }
        });
      let vals = labelled.map(function (d) {
        const isHi = d.v === hi;
        return '<text class="db__val' + (isHi ? " is-hi" : "") + '" x="' + (x(d.v) + (isHi ? 11 : 0)).toFixed(1) + '" y="' + (isHi ? (y + 4) : (y - 11)) + '" text-anchor="' + (isHi ? "start" : "middle") + '">' + d.v.toFixed(digits) + "</text>";
      }).join("");
      return '<g class="db__row"><text class="db__label" x="0" y="' + (y + 4) + '">' + esc(r.label) + "</text>" + rail + dots + vals + "</g>";
    })
    .join("");

  return '<svg class="dumbbell" viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="' + esc(o.aria || "Condition dumbbell chart") + '">' + grid + body + "</svg>";
}

/** Compact ranked list for the empty corner of an overview card. */
export function topThree(items, opts) {
  const o = opts || {};
  const digits = o.digits == null ? 1 : o.digits;
  return '<ol class="top3">' + items.map(function (it, i) {
    return '<li class="top3__row"><span class="top3__rank">' + (i + 1) + "</span>" +
      '<span class="top3__name" title="' + esc(it.label) + '">' + esc(it.label) + "</span>" +
      '<span class="top3__val">' + Number(it.value).toFixed(digits) + "</span></li>";
  }).join("") + "</ol>";
}
