// Perspective illustration for UIBO. Y is up, +Z faces the camera.
// The same lens projects the books, lantern, railings, loose leaves and island.
window.paperFlight = (canvas, images) => {
  const c = canvas.getContext('2d', { alpha: false });
  const { cos, sin, abs, sqrt, PI, min, max, floor, pow, exp, atan2 } = Math,
    tau = PI * 2;
  const clamp = (x, lo = 0, hi = 1) => min(hi, max(lo, x)),
    mix = (a, b, k) => a + (b - a) * k;
  const smooth = (a, b, x) => {
    let t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  let seed = 83263;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const noise = k => {
    const n = sin(k * 153.67 + 0.97) * 23282.291;
    return n - floor(n);
  };
  const wave = Array.from({ length: 1750 }, () => [random(), random(), random(), random()]);
  const stars = Array.from({ length: 1640 }, () => [random(), random(), random(), random()]);
  let W,
    H,
    unit,
    t,
    p,
    portrait,
    anchor,
    horizon,
    R,
    F,
    theta,
    camY,
    targetY,
    tilt,
    sx,
    sy,
    drag,
    boost,
    space,
    cloud,
    shift,
    flare;
  let hitAreas = [],
    lampDot,
    planeDot,
    planeHold,
    ripple,
    spines,
    hover,
    takeoff,
    release;
  const grad = (x, y, u, v, ...stops) => {
    const g = c.createLinearGradient(x, y, u, v);
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
    return g;
  };
  function disc(x, y, r, color) {
    if (r < 0.03) return;
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fill();
  }
  function shine(x, y, r, color, alpha) {
    if (alpha < 0.01 || r < 1) return;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(0.23, color + '8c');
    g.addColorStop(1, color + '00');
    c.save();
    c.globalAlpha *= clamp(alpha);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
    c.restore();
  }
  function poly(pts, col, edge, width = 0.55) {
    const a = pts[0];
    c.beginPath();
    c.moveTo(a.x, a.y);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
    c.closePath();
    c.fillStyle = col;
    c.fill();
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = width;
      c.stroke();
    }
  }
  function line(a, b, col, width = 1) {
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
    c.lineWidth = width;
    c.strokeStyle = col;
    c.stroke();
  }
  const xy = (x, y) => ({ x, y });
  function project(x, y, z) {
    const angle = theta,
      u = x * cos(angle) + z * sin(angle),
      v = z * cos(angle) - x * sin(angle);
    const d = R - v,
      h = y - camY;
    const k = F / max(1, d * cos(tilt) + h * sin(tilt));
    return { x: anchor + u * k, y: sy - (h * cos(tilt) - d * sin(tilt)) * k, k, z: v };
  }
  const axis = y => project(0, y, 0);
  const polar = (r, a, y) => project(r * sin(a), y, r * cos(a));
  const tones = (color, k) =>
    'rgb(' + [color >> 16, (color >> 8) & 255, color & 255].map(v => min(255, floor(v * k))) + ')';
  function mirror(item, x, y, w, h, opacity = 1, flip = false) {
    if (!item?.width || opacity < 0.01 || x + w < 0 || x > W || y > H || y + h < 0) return;
    c.save();
    c.globalAlpha *= min(1, opacity);
    if (flip) {
      c.translate(x + w, y);
      c.scale(-1, 1);
      c.drawImage(item, 0, 0, w, h);
    } else c.drawImage(item, x, y, w, h);
    c.restore();
  }
  function sky() {
    const hy = horizon,
      sea = 1 - smooth(0.78, 1.4, p);
    c.fillStyle = grad(0, 0, 0, H * 0.89, '#6facc5', '#afcfda', '#feedce', '#ffbe86');
    c.fillRect(0, 0, W, H);
    if (cloud > 0) {
      c.globalAlpha = cloud;
      c.fillStyle = grad(0, 0, 0, H, '#0a3979', '#3882b8', '#9dd3df', '#ffe9c4');
      c.fillRect(0, 0, W, H);
      c.globalAlpha = 1;
    }
    const sun = W * (portrait ? 0.23 : 0.515) - sin(theta) * unit * 48,
      sunY = H * (portrait ? 0.615 : 0.596) - cloud * H * 0.29;
    if (space < 1) {
      shine(sun, sunY, H * 0.67, '#ffdec0', 0.82);
      shine(sun, sunY, H * 0.28, '#fff3c7', 0.86);
      disc(sun, sunY, unit * 42, '#fffddd');
      shine(sun, sunY, unit * 87, '#fffde5', 0.92);
    }
    if (space > 0) {
      c.save();
      c.globalAlpha = space;
      c.fillStyle = grad(0, 0, 0, H, '#020517', '#071532', '#0a2850');
      c.fillRect(0, 0, W, H);
      shine(W * 0.76, H * 0.45, H * 0.74, '#1a4274', 0.58);
      for (const [x, y, z, s] of stars) {
        const a = (x * 2 + theta * 0.018 + 4) % 1,
          b = y * 0.95 + (a - 0.5) * 0.2;
        const u = a * W,
          v = b * H;
        const r = (0.5 + z ** 6 * 1.65) * unit;
        c.globalAlpha = space * (0.42 + sin(t * 1.2 + s * 80) * 0.16 + 0.39 * z);
        c.fillStyle = s > 0.8 ? '#ffdeb1' : '#d6efff';
        c.fillRect(u, v, r, r);
        if (z > 0.98) shine(u, v, 7 * unit, '#ccdeff', 0.56);
      }
      c.globalAlpha = space;
      const width = max(W * 1.25, H * 1.64);
      c.translate(W * 0.5, H * (portrait ? 0.62 : 0.53) + (1 - space) * H * 0.42);
      c.rotate(-0.163 + sin(drag) * 0.12);
      mirror(images.orbit, -width * 0.524, -width * 0.067, width, width * 0.6045, 1);
      shine(width * 0.186, width * 0.15, H * 0.26, '#c5dfff', 0.65);
      c.restore();
    }
    if (space >= 0.998) return;
    c.save();
    c.globalAlpha = 1 - space;
    // Clouds at different depths, with more parallax as the lens ascends.
    for (let i = 0; i < 11; i++) {
      const a = (i * 0.337 + 0.27 + sin(theta * 0.75) * 0.12 + t * (0.0009 + i * 0.00004) + 4) % 1;
      const size = (0.18 + noise(i + 3) * 0.39) * max(W, H);
      const y = hy - (0.018 + 0.15 * noise(i + 97)) * H + cloud * 0.15 * H;
      mirror(
        images['vapor' + ((i % 3) + 1)],
        a * (W + 0.4 * size) - size * 0.7,
        y - size * 0.19,
        size,
        size * (0.14 + noise(i) * 0.095),
        0.18 + 0.27 * noise(i + 11),
        i % 2
      );
    }
    const size = max(W, H * 1.15);
    mirror(
      images.vapor2,
      W * 0.5 + unit * (sin(t * 0.095) * 12 - 58 * sin(theta)),
      hy - 0.37 * size + H * 0.05,
      size * 0.91,
      size * 0.43,
      0.93,
      true
    );
    mirror(
      images.vapor1,
      W * 0.65 + unit * (sin(t * 0.1) * 14 - 66 * sin(theta)),
      hy - 0.23 * size,
      size * 0.58,
      size * 0.28,
      0.78
    );
    mirror(
      images.vapor3,
      -size * 0.37 + sin(theta * 0.65) * 110 * unit,
      hy - size * 0.163,
      size * 0.64,
      size * 0.21,
      0.73
    );
    if (sea > 0.001) {
      c.globalAlpha *= sea;
      for (let n = 0; n < 4; n++) {
        const pts = [xy(0, hy + 4)];
        for (let x = 0; x < W + 4; x += 3) {
          const u = x / W,
            a = x / unit / 29 + n * 67 + sin(theta) * 3;
          const k = floor(a),
            fract = a - k;
          const height =
            (0.57 +
              0.19 * sin(a * 0.87) +
              0.12 * cos(a * 2) +
              0.21 * mix(noise(k), noise(k + 1), fract) +
              0.048 * noise(x)) *
            (0.17 - 0.024 * n) *
            H *
            clamp(abs(u - 0.51) * 2.5 - 0.13 * n) *
            (0.67 + 0.33 * smooth(0.17, 0.485, u));
          pts.push(xy(x, hy - height));
        }
        pts.push(xy(W, hy + 4));
        poly(pts, ['#e0b4a8', '#b1999d', '#767e91', '#425d73'][n]);
      }
      c.fillStyle = grad(0, hy, 0, hy + H * 0.356, '#f7cfab', '#b6c3bd', '#578e9f', '#195675', '#083550');
      c.fillRect(0, hy, W, H);
      c.save();
      c.translate(sun, hy);
      c.scale(0.35, 1);
      shine(0, 0, H * 0.39, '#fff3b9', 0.89);
      c.restore();
      // Broken reflection of the tower, and wind on the water.
      const front = axis(0.18);
      for (let j = 0; j < 140; j++) {
        const q = j / 140,
          width = (0.95 - q * 0.45) * front.k * 5;
        c.fillStyle = j < 36 ? '#1b3649b3' : '#19415566';
        c.fillRect(
          anchor - width * 0.46 + unit * (sin(t * 2 + j) * 15 + q * sin(j * 2) * 50),
          front.y + q * H * 0.35,
          width,
          (1 + sin(j * 3) * 0.65) * unit * 2.5
        );
      }
      for (const [x, y, z, s] of wave) {
        const d = y * y,
          u = x * W + sin(s * 135 + t * (0.32 + d)) * unit * (3 + d * 37),
          v = hy + d * H * 0.55;
        if (v > H) continue;
        const gleam = abs(u - sun) < (34 + d * 147) * unit * (0.3 + z);
        let col = gleam ? '#fffedd' : z > 0.78 ? '#ffe5ca8a' : z > 0.53 ? '#43798e41' : '#193e5b38';
        c.fillStyle = col;
        const a = clamp(1 - (v - hy) / H);
        c.fillRect(
          u,
          v,
          (4 + s * 55) * (0.22 + d * 1.62) * unit * (0.77 + 0.24 * sin(t * 1.93 + s * 100)),
          (0.43 + z * d * 2.7) * unit * a
        );
      }
      shine(sun, hy, unit * 137, '#fffac9', 0.68);
      // Specular ripples and a tiny gaff-rigged boat give the island its scale.
      for (let i = 0; i < 232; i++) {
        const d = noise(i + 895),
          r = noise(i * 6.8);
        const x = sun + (r - 0.5) * (95 + 220 * d) * unit;
        const lit = 0.5 + 0.5 * cos(t * 2.4 + i);
        const v = hy + (0.016 + d * 0.248) * H + sin(t + i) * unit;
        c.globalAlpha = lit * sea * 0.8 * (1 - d);
        c.fillStyle = '#fffee6';
        c.fillRect(x, v, (1 + noise(i) * 23) * lit * unit, (1 + lit) * unit);
        if (lit > 0.95 && r < 0.43) line(xy(x, v - 3 * unit), xy(x, v + 4 * unit), '#fffada', unit);
      }
      c.globalAlpha = sea;
      const bx = W * (portrait ? 0.123 : 0.327) + unit * (16 * sin(0.12 * t) + 24 * sin(theta)),
        by = hy + unit * (portrait ? 33 : 73) + unit * sin(t);
      c.save();
      c.translate(bx, by);
      c.scale(unit, unit);
      c.rotate(0.038 * sin(t * 1.45));
      poly([xy(-26, 0), xy(22, 0), xy(14, 6), xy(-19, 6)], '#273246');
      line(xy(0, 0), xy(0, -53), '#4e423e', 1.6);
      poly([xy(-1, -49), xy(-4, -4), xy(-23, -4)], '#fff8d5', '#fff1b6');
      poly([xy(2, -42), xy(4, -4), xy(19, -4)], '#fffceb', '#b27c55');
      poly([xy(0, -53), xy(13, -51), xy(0, -48)], '#f63b13');
      for (let i = 0; i < 14; i++)
        line(
          xy(-20 + i * 1.3 + 5 * sin(t + i * 6), 8 + i * 2),
          xy(18 - i, 8 + i * 2),
          i < 2 ? '#303e5380' : '#fff6ce75',
          1.25
        );
      c.restore();
      if (ripple && t - ripple.start < 2) {
        const age = t - ripple.start;
        for (let j = 0; j < 4; j++) {
          const r = unit * (age * 116 - j * 23);
          if (r <= 0) continue;
          c.beginPath();
          c.ellipse(ripple.x, ripple.y, r, r * 0.27, 0, 0, tau);
          c.strokeStyle = 'rgba(255,254,220,' + (1 - age / 2) + ')';
          c.lineWidth = 1.7 * unit;
          c.stroke();
        }
      }
    }
    c.restore();
    if (cloud > 0.01) {
      for (let i = 0; i < 9; i++) {
        const a = (i * 0.381 + 0.07 + sin(theta) * 0.125 + t * 0.001) % 1;
        const size = (0.36 + 0.61 * noise(i + 55)) * max(W, H);
        mirror(
          images['vapor' + ((i % 3) + 1)],
          a * (W + size * 0.55) - size * 0.78,
          H * (0.62 + i * 0.026) - size * 0.15,
          size,
          size * 0.423,
          cloud * (1 - space) * 0.99,
          i % 2
        );
      }
    }
  }
  function seagulls() {
    if (space > 0.93) return;
    c.save();
    c.globalAlpha = 1 - space;
    for (let i = 0; i < 11; i++) {
      const k = noise(i + 25),
        x = ((((i < 6 ? 0.43 : 0.84) + k * 0.156 + t * 0.012 + 0.04 * sin(theta)) % 1.13) - 0.055) * W;
      const y = H * ((i < 6 ? 0.139 : 0.29) + 0.09 * k + 0.017 * sin(t * 0.55 + i * 1.14));
      c.globalAlpha = (1 - space) * (i < 6 ? 1 : smooth(0.37, 0.53, x / W));
      const r = (5 + noise(i + 24) * 12) * unit;
      const lift = (0.22 + 0.45 * sin(t * 2.31 + i * 2.7)) * r;
      c.beginPath();
      c.moveTo(x - r, y - lift);
      c.quadraticCurveTo(x - r * 0.5, y - r * 0.22 - lift * 0.59, x, y);
      c.quadraticCurveTo(x + r * 0.5, y - r * 0.32 - lift * 0.74, x + r, y - lift - r * 0.3);
      c.quadraticCurveTo(x + r * 0.35, y - r * 0.27 - lift * 0.5, x, y + r * 0.19);
      c.quadraticCurveTo(x - r * 0.5, y - lift * 0.61, x - r, y - lift);
      c.fillStyle = '#21394bd9';
      c.fill();
    }
    c.restore();
  }

  const leather = [
    0xb63924, 0x16445b, 0xe6c292, 0x25494d, 0xd75029, 0xf3dfba, 0x263853, 0xd69a4d, 0x844137, 0x143f4f, 0x135764,
    0xd54023, 0xe7c98e, 0x9d3626, 0x142f4b, 0xce4924, 0xefdcb4, 0x1a4659, 0xe14321,
  ];
  const count = leather.length;
  // The volumes settle one by one, then open into a helical staircase.
  const settle = i => 1 - smooth(0.023 * i, 0.568 + 0.023 * i, takeoff);
  function volume(i, Y, gap, spread, selected) {
    const a =
      0.34 * sin(i * 1.3 + 0.4) + 0.14 * cos(i * 2.64) + 0.075 * i - 0.59 + spread * i * 0.44 + settle(i) * 1.45;
    const w = 3.05 - i * 0.06 + noise(i) * 0.38,
      d = w * 0.67,
      h = 0.337 + noise(i + 41) * 0.014;
    const x = spread * 3.2 * sin(i * 0.92) + selected * 0.76 * sin(-theta - 0.42);
    const z = spread * 3.2 * cos(i * 0.92) + selected * 1.53 * cos(-theta - 0.42);
    const col = leather[i];
    const pt = (u, v, l) => project(x + u * cos(a) + l * sin(a), Y + v, z - u * sin(a) + l * cos(a));
    const bottom = pt(0, -h, 0),
      top = pt(0, h, 0);
    if (top.y > H + top.k * 6 || bottom.y < -bottom.k * 6) return;
    const caps = [
      [-w, d],
      [w, d],
      [w, -d],
      [-w, -d],
    ];
    const face = (y, shrink = 0) => caps.map(([u, v]) => pt(u * (1 - shrink), y, v * (1 - shrink)));
    const cap = v => {
      const corners = face(v);
      const shade = v < 0 ? 0.73 : 1.12;
      poly(
        corners,
        grad(
          corners[0].x,
          corners[0].y,
          corners[2].x,
          corners[2].y,
          tones(col, shade * 1.4),
          tones(col, shade),
          tones(col, shade * 0.61)
        ),
        '#33271787',
        0.9
      );
      if (abs(camY - Y) < 0.35 || (gap < 0.8 && v < 0)) return;
      for (const margin of [0.069, 0.101]) {
        const rule = face(v, margin);
        rule.forEach((q, j) => line(q, rule[(j + 1) % 4], '#ffdb8b90', max(0.42, top.k * 0.016)));
      }
      const rose = (scale, offset) =>
        Array.from({ length: 24 }, (_, i) => {
          const a = (i * tau) / 24 + offset,
            r = w * scale * (i % 2 ? 0.36 : 1);
          return pt(r * cos(a), v, r * sin(a));
        });
      poly(rose(0.253, 0), '#ffd78583');
      poly(rose(0.182, 0.26), '#fff2b699');
      const ring = Array.from({ length: 30 }, (_, i) =>
        pt(w * 0.295 * cos((tau * i) / 30), v, w * 0.295 * sin((tau * i) / 30))
      );
      ring.forEach((a, i) => line(a, ring[(i + 1) % 30], '#ffe28c91', 0.64));
      if (gap < 0.8 && i < count - 1) poly(corners, '#37151745');
    };
    const heightSign = camY > Y ? 1 : -1;
    cap(-h * heightSign);
    // Cloth covers, a recessed page block, the rounded spine and hot foil rules.
    for (let j = 0; j < 4; j++) {
      const A = caps[j],
        B = caps[(j + 1) % 4],
        over = j % 2 === 0 ? w : d;
      const normal = a + theta + (j * PI) / 2;
      const dot = cos(normal);
      if (dot * R < (j % 2 === 0 ? d : w) + x * sin(theta) - z * cos(theta) - 0.42) continue;
      const loc = (q, v, inset = 0) => pt(mix(A[0], B[0], q) * (1 - inset), v, mix(A[1], B[1], q) * (1 - inset));
      const patch = (q, r, v, u, ink, inset = 0) =>
        poly([loc(q, v, inset), loc(r, v, inset), loc(r, u, inset), loc(q, u, inset)], ink);
      const q1 = loc(0, 0),
        q2 = loc(1, 0),
        intensity = clamp(0.46 - 0.52 * sin(normal) + 0.13 * cos(normal));
      const b = 0.56 + intensity * 0.63;
      const layer = [loc(0, h), loc(1, h), loc(1, -h), loc(0, -h)];
      poly(layer, tones(col, b), 'rgba(35,16,12,.7)', 0.6);
      if (j === 0) {
        const vertical = grad(
          0,
          top.y,
          0,
          bottom.y,
          tones(col, b * 0.54),
          tones(col, b * 1.25),
          tones(col, b),
          tones(col, b * 0.61)
        );
        poly(layer, vertical);
        const gold = grad(q1.x, q1.y, q2.x, q2.y, '#ab6d28', '#fff7ae', '#f8bc55', '#ffdf8a', '#ac732c');
        for (const q of [0.04, 0.055, 0.146, 0.854, 0.945, 0.96]) patch(q, q + 0.007, -h, h, gold);
        for (const q of [0.096, 0.902]) patch(q - 0.009, q + 0.009, -h, h, '#522715a8');
        for (const v of [-h * 0.76, h * 0.76]) line(loc(0.16, v), loc(0.846, v), gold, max(0.55, top.k * 0.013));
        const center = pt(0, 0, d);
        const width = q2.x - q1.x;
        if (width > 20) {
          c.save();
          c.translate(center.x, center.y);
          c.rotate(atan2(q2.y - q1.y, q2.x - q1.x));
          c.scale(max(0.06, width / (over * 2 * center.k)), 1);
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.font = '600 ' + max(6, center.k * 0.219) + 'px Georgia,serif';
          c.fillStyle = '#ffe3a1';
          const name =
            p > 0.72 && p < 1.26 && spines?.[i] ? spines[i] : 'U I B O    •    ' + String(i + 1).padStart(2, '0');
          c.fillText(name, 0, 0, w * center.k * 1.23);
          c.restore();
        }
        if (p > 0.72 && p < 1.26) {
          hitAreas.push({ points: layer, i });
        }
      } else {
        patch(
          0.012,
          0.988,
          -h + 0.056,
          h - 0.056,
          grad(
            q1.x,
            q1.y,
            q2.x,
            q2.y,
            tones(0xb99b70, b),
            tones(0xffedcc, b),
            tones(0xf3d3a3, b * 0.97),
            tones(0xffefde, b)
          )
        );
        for (let k = 0; k < 12; k++) {
          const v = (noise(k + i) - 0.5) * 0.48;
          line(loc(0.013, v), loc(0.987, v), k % 3 ? '#68412036' : '#ffffe695', max(0.46, top.k * 0.012));
        }
        patch(0.012, 0.988, h - 0.13, h - 0.044, '#25121749');
        if (p > 0.72 && p < 1.26) hitAreas.push({ points: layer, i });
      }
      patch(0, 1, h * 0.9, h, tones(col, b * 1.29));
      patch(0, 1, -h, -h * 0.85, '#170d1b60');
      if (selected > 0.22) line(layer[0], layer[1], '#ffdc81', top.k * 0.038);
      if ((j === 1 && i % 4 === 1) || (j === 3 && i % 5 === 0)) {
        const q = 0.35 + noise(i) * 0.39;
        poly(
          [
            loc(q - 0.05, 0),
            loc(q + 0.05, 0),
            loc(q + 0.055, -0.85, -0.15),
            loc(q, -0.72, -0.13),
            loc(q - 0.055, -0.88, -0.14),
          ],
          i % 2 ? '#d03b21' : '#f4ab27',
          '#62220c66'
        );
      }
    }
    cap(h * heightSign);
  }
  function island() {
    if (axis(3.1).y > H + H * 0.38) return;
    const center = axis(0.3),
      k = center.k;
    c.save();
    for (let j = 0; j < 21; j++) {
      const width = (7.8 + 0.5 * sin(t * 1.22 + j * 3) + j * 0.187) * k;
      c.beginPath();
      c.ellipse(center.x, center.y + 8 * unit, width, width * 0.141, 0, 0, tau);
      c.strokeStyle = j % 4 ? '#fff3cf8a' : '#a1c5ccbb';
      c.lineWidth = j % 3 ? unit * 0.8 : unit * 3;
      c.stroke();
    }
    const n = 70,
      ring = (r, y, q) =>
        Array.from({ length: n }, (_, i) =>
          polar(r * (0.84 + 0.28 * noise(i * 0.98) + 0.08 * sin(i * 0.51)), (tau * i) / n, y + noise(i + 9) * q)
        );
    const rock = [ring(4.1, 1.43, 0.12), ring(5.3, 1.3, 0.25), ring(6.5, 0.48, 0.55), ring(7.3, 0.0, 0.19)];
    poly(rock[0], '#948859');
    for (let l = 0; l < 3; l++) {
      const top = rock[l],
        base = rock[l + 1];
      const order = Array.from({ length: n }, (_, i) => i).sort((i, j) => base[i].z - base[j].z);
      for (const i of order) {
        const j = (i + 1) % n;
        const a = base[i],
          b = base[j],
          d = top[i],
          e = top[j];
        const light = 0.5 - 0.28 * sin((tau * i) / n + theta);
        const tone = l === 0 ? 0x686448 : l === 1 ? 0x414a49 : 0x2a383f;
        const br = 0.53 + light * 0.62 + noise(i + l) * 0.65;
        poly([a, b, d], tones(tone, br), tones(tone, br));
        poly([e, b, d], tones(tone, br * 1.36), tones(tone, br * 1.36));
        if (l === 2) line(a, b, '#ffeacaa1', 1.1 * unit);
      }
    }
    for (let i = 0; i < 54; i++) {
      const a = (tau * i) / 54,
        tr = polar(4.6 + 0.8 * noise(i), a, 1.32);
      if (tr.z > 2.3 || sin(a * 5) < -0.13) continue;
      const height = (0.55 + 2.2 * noise(i * 35)) * k;
      const radius = height * 0.152;
      line(tr, xy(tr.x, tr.y - height), '#3c3826', unit);
      for (let j = 0; j < 6; j++) {
        const v = 0.22 + j * 0.123,
          y = tr.y - height * v;
        poly(
          [
            xy(tr.x - radius * (1 - v), y),
            xy(tr.x + radius * (1 - v), y),
            xy(tr.x - unit * 2, y - height * (1 - v) * 0.5),
          ],
          j % 2 ? '#183531' : '#284239'
        );
      }
    }
    c.restore();
  }
  function lantern(y) {
    const point = (r, a, h) => polar(r, a, y + h);
    const ink = '#142236',
      lit = '#f3bc60';
    function drum(r, q, start, end, paint, segments = 32) {
      const top = [],
        base = [],
        hull = [];
      for (let j = 0; j < segments; j++) {
        top.push(point(q, (tau * j) / segments, end));
        base.push(point(r, (tau * j) / segments, start));
      }
      for (let j = 0; j < segments; j++) {
        const i = (j + 1) % segments;
        const light = clamp(-sin(theta + (tau * (j + 0.5)) / segments) * 0.86 + 0.5);
        hull.push([base[j], base[i], top[i], top[j], tones(paint, 0.51 + 0.88 * light)]);
      }
      poly(camY > y + start ? base : top, tones(paint, 0.62));
      hull.sort((a, b) => a[0].z + a[1].z - b[0].z - b[1].z);
      for (const [a, b, d, e, color] of hull) poly([a, b, d, e], color, color, 0.65);
      if (camY > y + end) poly(top, tones(paint, 1.04));
      if (camY < y + start) poly(base, tones(paint, 0.53));
    }
    const lamp = axis(y + 2.21),
      k = lamp.k;
    lampDot = lamp;
    const rail = front => {
      const segments = 24;
      for (let i = 0; i < segments; i++) {
        const a = (tau * i) / segments,
          b = a + tau / segments;
        if (cos(a + theta) > 0 !== front) continue;
        const A = point(1.99, a, 0.7),
          B = point(1.99, a, 1.57);
        line(A, B, ink, k * 0.036);
        for (const j of [1.12, 1.57]) line(point(1.99, a, j), point(1.99, b, j), ink, k * 0.034 + 0.44);
        disc(B.x, B.y, k * 0.041, lit);
      }
    };
    drum(1.44, 1.36, 0, 0.31, 0xeace9c);
    drum(1.34, 2.08, 0.31, 0.67, 0x354353);
    drum(2.12, 2.12, 0.67, 0.78, 0x1b3040);
    rail(false);
    drum(1.35, 1.18, 0.78, 1.47, 0xe9d8b9, 14);
    drum(1.26, 1.26, 1.44, 1.58, 0x362c29);
    // A banded Fresnel lens and a rotating light, set behind the ironwork.
    drum(1.12, 1.12, 1.57, 2.96, 0xe78034, 12);
    const gleam = 0.54 + 0.46 * cos(t * 0.94 + drag);
    shine(lamp.x, lamp.y, 2 * k, '#ffa437', 0.67);
    disc(lamp.x, lamp.y, k * 0.643, '#fff4bb');
    for (let i = 0; i < 13; i++) {
      const a = lamp.y + (i - 6) * k * 0.092;
      line(xy(lamp.x - k * 0.94, a), xy(lamp.x + k * 0.94, a), '#ffe3918a', k * 0.032);
    }
    for (let i = 0; i < 12; i++) {
      const a = (tau * i) / 12;
      if (cos(theta + a) < 0) continue;
      line(point(1.14, a, 1.53), point(1.14, a, 2.96), ink, k * 0.067);
    }
    drum(1.39, 1.39, 2.92, 3.05, 0x263643);
    drum(1.47, 0.23, 3.05, 3.98, 0xd53b1a, 16);
    drum(0.29, 0.25, 3.93, 4.11, 0x27353b);
    const mast = axis(y + 5.2);
    line(axis(y + 4), mast, ink, k * 0.046);
    disc(mast.x, mast.y, k * 0.073, lit);
    const flag = [];
    for (let i = 0; i < 22; i++) {
      const u = i / 21;
      flag.push(xy(mast.x + u * k * 1.63, mast.y + k * (0.09 + 0.122 * sin(u * 7 - t * 4) * u + 0.12 * u)));
    }
    for (let i = 21; i >= 0; i--) {
      const u = i / 21;
      flag.push(xy(mast.x + u * k * 1.63, mast.y + k * (0.64 + 0.122 * sin(u * 7 - t * 4) * u - 0.18 * u)));
    }
    poly(flag, '#e63719', '#9f3316', 0.52);
    rail(true);
    shine(lamp.x, lamp.y, k * 1.25, '#ffba38', 0.83);
    shine(lamp.x, lamp.y, k * 0.64, '#fffcce', 1);
    const reach = unit * max(470, 700 * gleam);
    const dir = sin(t * 0.62 + drag) * 0.185 + 0.04;
    c.save();
    c.translate(lamp.x, lamp.y);
    c.rotate(dir);
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = 0.48 + 0.22 * gleam;
    poly(
      [xy(0, -0.21 * k), xy(-reach, -reach * 0.11), xy(-reach, reach * 0.105), xy(0, k * 0.21)],
      grad(-reach, 0, 0, 0, '#ffd48100', '#ffd98442', '#ffd58aab')
    );
    line(
      xy(-4.1 * k, 0),
      xy(4.1 * k, 0),
      grad(-4.1 * k, 0, 4.1 * k, 0, '#ffd97800', '#fff4c7', '#ffba4700'),
      max(1, k * 0.026)
    );
    c.restore();
  }

  function paper(q, front) {
    const i = q,
      a = q * 2.4 + t * 0.145,
      r = 4.5 + noise(i + 7) * 3.8;
    if (cos(a + theta) > 0 !== front) return;
    const height = ((noise(i * 17) * 31 + ((t * (0.31 + noise(i))) % 31)) % 31) - 3 + cloud * 9;
    const x = r * sin(a),
      z = r * cos(a);
    const o = project(x, height, z),
      size = (0.23 + noise(i + 82) * 0.68) * (0.82 + cloud * 0.45);
    if (o.x < 0.33 * W || o.x > W + o.k || o.y > H + o.k || o.y < -o.k) return;
    const turn = a * 2 + sin(t * 1.3 + q),
      angle = cos(q * 13 + t * 0.62) * 1.22;
    const position = (u, v) => {
      const xx = size * (cos(angle) * u - sin(angle) * v);
      const yy = size * (sin(angle) * u + cos(angle) * v - 0.22 * u * u);
      return project(x + cos(turn) * xx, height + yy, z + sin(turn) * xx);
    };
    const leaf = [];
    for (let i = 0; i <= 6; i++) leaf.push(position(i / 6 - 0.5, 0.66));
    for (let i = 6; i >= 0; i--) leaf.push(position(i / 6 - 0.5, -0.66));
    const g = grad(o.x - size * o.k * 0.6, o.y, o.x + size * o.k * 0.48, o.y, '#ddbb9b', '#fffcec', '#f6dfba');
    poly(leaf, g, '#ad6b483b', 0.6);
    for (let i = 0; i < 6; i++)
      line(
        position(-0.31, 0.31 - i * 0.11),
        position(i === 5 ? 0.09 : 0.32, 0.31 - i * 0.11),
        i === 0 ? '#ab473996' : '#845f3e5c',
        max(0.5, o.k * 0.015 * size)
      );
  }
  function plane() {
    // Paper dart, banked about its longitudinal axis. Its wake follows the same curve.
    const a = p * PI * 2.65 + sin(t * 0.34) * 0.12,
      prop = sin(PI * (p - floor(p)));
    const centerX = portrait ? W * 0.56 : W * 0.59,
      centerY = H * (portrait ? 0.701 : 0.765);
    const entry = 1 - takeoff;
    const size = unit * (portrait ? 92 : 132) * (1 - 0.34 * prop + 0.52 * entry) * (hover === 'plane' ? 1.06 : 1);
    const gx = clamp(
      mix(centerX, anchor, smooth(0.25, 0.95, prop)) + W * (portrait ? 0.34 : 0.265) * sin(a - 0.48) + unit * 42 * sx,
      size * 0.56,
      W - size * 0.66
    );
    const gy =
      centerY -
      unit * (portrait ? 50 : 89) * sin(a - 0.6) -
      prop * H * 0.23 +
      sin(t * 1.14) * 8 * unit +
      shift * unit * 38;
    const fly = release ? smooth(0, 0.63, t - release.start) : 1;
    const x = planeHold?.x ?? mix(release?.x ?? gx, gx, fly) - entry * W * 0.57;
    const y = planeHold?.y ?? mix(release?.y ?? gy, gy, fly) - sin(fly * PI) * H * 0.15 + entry * H * 0.33;
    const rot = -0.28 - 0.32 * cos(a - 0.8) - 0.32 * shift - 0.42 * prop - 0.55 * boost;
    const bank = 0.47 * sin(t * 0.79 + a) + 0.24 * sx + 0.21 * prop;
    planeDot = { x, y, k: size, rot };
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.lineCap = 'round';
    c.setLineDash([size * 0.04, size * 0.055]);
    c.lineDashOffset = -t * size * 0.091;
    c.strokeStyle = grad(-size * 3, 0, -size * 0.3, 0, '#fffbe000', '#fff9deba', '#fffbe9');
    c.lineWidth = max(1, unit * 1.5);
    c.beginPath();
    c.moveTo(-size * 0.39, 0);
    c.bezierCurveTo(-size * 1.9, size * 0.07, -size * 1.4, -size * 1.15, -size * 2.54, -size * 0.55);
    c.bezierCurveTo(-size * 3.28, -size * 0.22, -size * 2.41, size * 0.31, -size * 2.3, -size * 0.19);
    c.bezierCurveTo(-size * 2.2, -size * 0.69, -size * 3.44, -size * 0.69, -size * 4.3, -size * 0.45);
    c.stroke();
    c.setLineDash([]);
    const v = (u, l, z) => xy((u + 0.24 * z) * size, (l + z * (0.68 + bank * 0.35)) * size);
    const nose = v(0.59, 0, 0),
      crease = v(-0.39, 0, 0),
      fold = v(-0.44, 0.185, 0),
      left = v(-0.54, 0, -0.5),
      right = v(-0.54, 0, 0.5);
    poly([nose, left, crease], grad(left.x, left.y, nose.x, 0, '#ffae61', '#ff6427', '#ff4111'), '#bf3a19', 0.65);
    poly([crease, fold, nose], '#a52d18');
    poly([nose, v(-0.3, 0.08, 0.035), fold], '#70210c');
    poly(
      [nose, right, v(-0.3, 0.08, 0.035)],
      grad(right.x, right.y, nose.x, 0, '#df3718', '#ff6422', '#ffb34a'),
      '#c63512',
      0.65
    );
    line(left, nose, '#fff0c6', max(0.7, size * 0.01));
    line(v(-0.3, 0.08, 0.035), nose, '#ffd69e', max(0.6, size * 0.009));
    c.restore();
  }
  function lens(path) {
    for (let i = 1; i < path.length; i++) {
      const b = path[i],
        a = path[i - 1];
      if (p <= b[0]) {
        const k = clamp((p - a[0]) / (b[0] - a[0]));
        // Cubic interpolation keeps the camera velocity continuous at each waypoint.
        const prev = path[i - 2] || a,
          next = path[i + 1] || b;
        return a.slice(1).map((v, j) => {
          const m = j + 1,
            d = b[0] - a[0];
          const before = (d * (b[m] - prev[m])) / (b[0] - prev[0]);
          const after = (d * (next[m] - a[m])) / (next[0] - a[0]);
          return mix(v, b[m], k * k * (3 - 2 * k)) + k * (1 - k) * ((1 - k) * before - k * after);
        });
      }
    }
    return path.at(-1).slice(1);
  }
  function draw(state) {
    const { width, height, time, phase, yaw, cursorX, cursorY, thrust, book, unfold, launch, leaving } = state;
    W = width;
    H = height;
    portrait = W / H < 0.88;
    planeHold = state.plane;
    ripple = state.ripple;
    spines = state.labels;
    hover = state.hover;
    takeoff = launch;
    release = state.release;
    t = time;
    p = phase;
    drag = yaw;
    boost = thrust;
    sx = cursorX;
    shift = cursorY;
    flare = leaving;
    unit = min(H / 900, W / (portrait ? 540 : 1030));
    space = smooth(2.22, 2.82, p);
    cloud = smooth(0.53, 1.8, p);
    const spread = smooth(1.04, 1.97, p) * (1 - smooth(2.08, 2.89, p));
    const gap = 0.705 + 0.97 * smooth(1.06, 2.11, p) + 0.58 * smooth(2, 2.72, p);
    const roof = 1.53 + gap * count + settle(count - 1) * count * 0.51;
    // Orbit, push in at the shelf, look straight up through the helix, then crest the light.
    const [distance, aim, elevation, angle, lensSize] = lens([
      [0, 34, 9.9, 3.95, 0.34, 1.17],
      [0.52, 19, 8.2, 3.9, 1.32, 1.09],
      [1, 12.9, 7.55, 7.89, 0.13, 1.1],
      [1.34, 12.4, 12.8, 9.2, -0.67, 1.09],
      [1.75, 19.4, 22.5, 15.1, -2.21, 1.1],
      [2, 22.8, 25.84, 19, -3.04, 1.035],
      [2.33, 10.2, 34.7, 23, -4.63, 0.9],
      [2.56, 7.8, 44, 36.4, -5.81, 0.81],
      [2.76, 9.8, roof + 1.4, roof + 1.8, -6.97, 1.01],
      [3, 14.15, roof + 1.37, roof + 5.75, -7.69, 1.07],
    ]);
    const entry = 1 - launch;
    F = H * lensSize * (portrait ? min(0.72, (W / H) * 1.61) : 1);
    R = distance * (1 + 0.21 * entry);
    theta = angle + drag + sx * 0.132 + 0.028 * sin(0.32 * t) - 0.38 * entry;
    targetY = aim + 0.22 * shift - 0.99 * entry + 0.25 * boost;
    camY = elevation + 0.45 * shift + 0.1 * sin(t * 0.68);
    tilt = atan2(targetY - camY, R);
    anchor = W * (portrait ? 0.592 : 0.692) + unit * sx * 11;
    sy = H * (portrait ? 0.624 + 0.044 * cloud : 0.483 + 0.055 * spread);
    horizon = min(H * 1.22, sy + F * Math.tan(tilt));
    hitAreas = [];
    lampDot = null;
    c.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    c.globalAlpha = 1;
    c.lineJoin = 'round';
    sky();
    seagulls();
    const papers = 14 + floor(54 * spread + 13 * space);
    for (let j = 1; j < papers; j++) paper(j, false);
    island();
    const order = Array.from({ length: count }, (_, i) => i);
    const at = i => 1.53 + gap * (i + 0.5) + settle(i) * (i + 1) * 0.51;
    order.sort((i, j) => abs(at(j) - camY) - abs(at(i) - camY));
    if (camY < roof) lantern(roof);
    for (const i of order) {
      const k = smooth(0.57, 0.99, p) * (1 - smooth(1.02, 1.33, p));
      const selection = k * max(max(0, 1 - abs(book - i)) * unfold, hover === i ? 0.19 : 0);
      volume(i, at(i), gap, spread, selection);
    }
    if (camY >= roof) lantern(roof);
    for (let j = 1; j < papers; j++) paper(j, true);
    const middle = sin(PI * (p - floor(p)));
    if (p > 1 && p < 2.91) {
      for (let i = 0; i < 3; i++) {
        const a = smooth(1.2, 1.8, p) * (1 - smooth(2.23, 2.48, p));
        const s = max(W, H) * (0.74 + 0.32 * middle);
        const x = W * (i * 0.65 - 0.41) + unit * sin(theta * 0.8 + i) * 96;
        const y = H * (0.81 + 0.1 * sin(i * 2.61)) - (p > 2 ? (p - 2) * H * 2.16 : 0);
        mirror(images['vapor' + (i + 1)], x, y, s, s * 0.51, a * 0.95, i === 1);
      }
    }
    if (boost > 0 || (p > 2.12 && p < 2.8)) {
      c.save();
      const energy = max(boost * 0.6, sin(PI * clamp((p - 2.12) / 0.68)));
      const u = W * 0.65,
        v = H * 0.29;
      for (let j = 0; j < 112; j++) {
        const a = j * 14.17,
          d = (noise(j + 26) + t * 1.25) % 1;
        const r = (0.15 + d * d) * H,
          z = r * (1 + 0.37 * energy);
        c.globalAlpha = energy * (1 - d) * 0.64;
        line(
          xy(u + r * cos(a), v + r * sin(a)),
          xy(u + z * cos(a), v + z * sin(a)),
          j % 3 ? '#fffffc' : '#ffbb69',
          unit * (1 + noise(j) * 1.5)
        );
      }
      c.restore();
    }
    plane();
    if (flare > 0) {
      const k = smooth(0, 0.83, flare);
      const x = mix(lampDot?.x ?? W * 0.68, W / 2, k),
        y = mix(max(0, lampDot?.y ?? H * 0.56), H * 0.5, k);
      shine(x, y, (W + H) * k * 1.42, '#fff2c9', k * 2);
      shine(x, y, (W + H) * k * k, '#fff8e8', k * 2.4);
      c.fillStyle = 'rgba(255,249,230,' + smooth(0.2, 0.9, flare) + ')';
      c.fillRect(0, 0, W, H);
    }
    return { plane: planeDot, lamp: lampDot, books: hitAreas };
  }
  return draw;
};
