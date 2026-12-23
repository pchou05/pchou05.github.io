/**
 * Boids portrait module
 * Thousands of particles settle into a halftone portrait. Moving the pointer
 * through it breaks nearby particles off into a small flock that swims back
 * home; clicking scatters a small burst.
 *
 * Points file: 6 bytes per particle, little-endian
 *   uint16 x, uint16 y (0..4000, normalised to the portrait's longest side),
 *   uint8 tone (0..255 brightness), uint8 edge (0..255 edge strength)
 */

const CFG = {
    sep: 0.45,      // separation strength
    coh: 0.55,      // cohesion strength
    pull: 0.45,     // how hard the cursor pulls the flock
    radius: 70,     // disturb radius in px
    aspect: 0.912,  // portrait width / height
    lime: '#C6FF3D',
    bg: '#050505'
};

export async function initBoidsPortrait(canvasId, pointsUrl, hintId) {
    const cv = document.getElementById(canvasId);
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');

    const buf = await fetch(pointsUrl).then(r => r.arrayBuffer());
    const view = new DataView(buf);
    const N = Math.floor(buf.byteLength / 6);
    const PX = new Float32Array(N), PY = new Float32Array(N), TONE = new Float32Array(N), EDGE = new Float32Array(N);
    for (let i = 0, o = 0; i < N; i++, o += 6) {
        PX[i] = view.getUint16(o, true) / 4000;
        PY[i] = view.getUint16(o + 2, true) / 4000;
        TONE[i] = view.getUint8(o + 4) / 255;
        EDGE[i] = view.getUint8(o + 5) / 255;
    }
    const hint = hintId && document.getElementById(hintId);
    if (hint) hint.textContent = N.toLocaleString() + ' agents · move through the portrait · click to scatter';

    const x = new Float32Array(N), y = new Float32Array(N), vx = new Float32Array(N), vy = new Float32Array(N);
    const hx = new Float32Array(N), hy = new Float32Array(N), ex = new Float32Array(N), sz = new Float32Array(N);

    // Colour per particle: grey halftone ramp, strong edges pulled toward lime.
    // Particles are grouped by colour so each frame needs few fillStyle changes.
    const lime = [198, 255, 61], cols = [], keyMap = new Map(), bucket = new Uint16Array(N);
    const mix = (a, b, t) => a + (b - a) * t;
    for (let i = 0; i < N; i++) {
        const g = mix(46, 246, Math.pow(TONE[i], 1.25));
        const e = Math.min(1, Math.max(0, (EDGE[i] - 0.45) * 2.2));
        const r = Math.round(mix(g, lime[0], e) / 12) * 12;
        const gg = Math.round(mix(g, lime[1], e) / 12) * 12;
        const b = Math.round(mix(g * 0.98, lime[2], e) / 12) * 12;
        const k = r + ',' + gg + ',' + b;
        if (!keyMap.has(k)) { keyMap.set(k, cols.length); cols.push('rgb(' + k + ')'); }
        bucket[i] = keyMap.get(k);
    }
    const groups = cols.map(() => []);
    for (let i = 0; i < N; i++) groups[bucket[i]].push(i);

    let W = 0, H = 0;

    function layout() {
        const dpr = Math.min(devicePixelRatio || 1, 2);
        W = cv.clientWidth; H = cv.clientHeight;
        cv.width = W * dpr; cv.height = H * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const mobile = W < 760;
        let ph, pw, ox;
        if (mobile) {
            ph = Math.min(H * 0.6, W / 0.92);
            pw = ph * CFG.aspect;
            ox = (W - pw) / 2;
        } else {
            // Keep the portrait in the space to the right of the hero text
            const copy = cv.parentElement.querySelector('.hero-copy');
            const cvLeft = cv.getBoundingClientRect().left;
            const textRight = copy ? copy.getBoundingClientRect().right - cvLeft + 24 : W * 0.5;
            const avail = Math.max(W * 0.3, W - textRight - 16);
            pw = Math.min(H * 0.92 * CFG.aspect, avail);
            ph = pw / CFG.aspect;
            ox = textRight + (W - textRight - pw) / 2;
            if (ox + pw > W) ox = W - pw;
        }
        const oy = H - ph;
        const spacing = ph / 118;
        for (let i = 0; i < N; i++) {
            hx[i] = ox + PX[i] * ph;
            hy[i] = oy + PY[i] * ph;
            sz[i] = Math.max(1.2, spacing * (0.28 + 0.5 * Math.max(TONE[i], EDGE[i] * 0.8)));
        }
    }

    // Pointer
    let px = -1e4, py = -1e4, pin = false, lastMove = 0;
    const setP = e => {
        const r = cv.getBoundingClientRect();
        px = e.clientX - r.left; py = e.clientY - r.top;
        pin = true; lastMove = performance.now();
    };
    cv.addEventListener('pointermove', setP);
    cv.addEventListener('pointerdown', e => { setP(e); shock(px, py); });
    cv.addEventListener('pointerleave', () => { pin = false; });

    function shock(cx, cy) {
        if (reduce.matches) return;
        const R = Math.max(W, H) * 0.16;
        for (let i = 0; i < N; i++) {
            const dx = x[i] - cx, dy = y[i] - cy, d = Math.hypot(dx, dy) + 0.01;
            if (d < R) {
                const f = (1 - d / R) * 10;
                vx[i] += dx / d * f; vy[i] += dy / d * f; ex[i] = 1;
            }
        }
    }

    // Spatial hash of excited agents, rebuilt each frame
    const CELL = 26, grid = new Map();
    const cellKey = (cx, cy) => cx * 73856093 ^ cy * 19349663;

    function step(dt) {
        const R = CFG.radius, R2 = R * R;
        const near = pin && performance.now() - lastMove < 1600;
        grid.clear();
        for (let i = 0; i < N; i++) {
            if (ex[i] > 0) {
                const k = cellKey((x[i] / CELL) | 0, (y[i] / CELL) | 0);
                let a = grid.get(k);
                if (!a) grid.set(k, a = []);
                a.push(i);
            }
        }
        const t = performance.now() * 0.001;
        for (let i = 0; i < N; i++) {
            const X = x[i], Y = y[i];
            if (near) { const dx = X - px, dy = Y - py; if (dx * dx + dy * dy < R2) ex[i] = 1; }
            const e = ex[i];
            let ax = 0, ay = 0;
            if (e > 0) {
                // Flocking: separation, alignment, cohesion with nearby excited agents
                const cx = (X / CELL) | 0, cy = (Y / CELL) | 0;
                let n = 0, sx = 0, sy = 0, avx = 0, avy = 0, mx = 0, my = 0;
                for (let gx = -1; gx <= 1; gx++) for (let gy = -1; gy <= 1; gy++) {
                    const a = grid.get(cellKey(cx + gx, cy + gy));
                    if (!a) continue;
                    for (let q = 0, L = Math.min(a.length, 40); q < L; q++) {
                        const j = a[q];
                        if (j === i) continue;
                        const dx = X - x[j], dy = Y - y[j], d2 = dx * dx + dy * dy;
                        if (d2 > CELL * CELL || d2 < 0.01) continue;
                        n++; mx += x[j]; my += y[j]; avx += vx[j]; avy += vy[j];
                        if (d2 < 100) { sx += dx / d2; sy += dy / d2; }
                    }
                }
                if (n) {
                    ax += sx * CFG.sep * 6; ay += sy * CFG.sep * 6;
                    ax += (avx / n - vx[i]) * 0.06; ay += (avy / n - vy[i]) * 0.06;
                    ax += (mx / n - X) * 0.004 * CFG.coh; ay += (my / n - Y) * 0.004 * CFG.coh;
                }
                if (near) {
                    // Pull toward the cursor with a sideways component so the flock orbits
                    const dx = px - X, dy = py - Y, d = Math.hypot(dx, dy) + 1;
                    const f = CFG.pull * 0.3 * Math.min(1, 90 / d);
                    ax += dx / d * f - dy / d * f * 0.6;
                    ay += dy / d * f + dx / d * f * 0.6;
                } else {
                    ax += Math.cos(t * 0.7 + i) * 0.05;
                    ay += Math.sin(t * 0.9 + i * 1.3) * 0.05;
                }
                if (!near || (X - px) ** 2 + (Y - py) ** 2 > R2 * 1.8) {
                    ex[i] = Math.max(0, e - dt * (near ? 0.8 : 0.6));
                }
            }
            // Homing, blended in as excitement fades; tiny drift keeps it alive
            const w = 1 - Math.min(1, e * 1.6);
            const hxx = hx[i] + Math.sin(t * 1.3 + i * 0.37) * 0.35;
            const hyy = hy[i] + Math.cos(t * 1.1 + i * 0.71) * 0.35;
            ax += (hxx - X) * 0.045 * w; ay += (hyy - Y) * 0.045 * w;
            let VX = (vx[i] + ax) * (e > 0 ? 0.965 : 0.82);
            let VY = (vy[i] + ay) * (e > 0 ? 0.965 : 0.82);
            const sp = Math.hypot(VX, VY), max = e > 0 ? 4 : 12;
            if (sp > max) { VX *= max / sp; VY *= max / sp; }
            if (e > 0 && sp < 1.4 && w < 0.5) { VX += Math.cos(i) * 0.3; VY += Math.sin(i) * 0.3; }
            vx[i] = VX; vy[i] = VY; x[i] = X + VX; y[i] = Y + VY;
        }
    }

    function draw(clear) {
        ctx.fillStyle = clear ? CFG.bg : 'rgba(5,5,5,.38)';
        ctx.fillRect(0, 0, W, H);
        for (let b = 0; b < groups.length; b++) {
            const g = groups[b];
            ctx.fillStyle = cols[b];
            for (let k = 0; k < g.length; k++) {
                const i = g[k];
                if (ex[i] > 0.15) continue;
                const s = sz[i];
                ctx.fillRect(x[i] - s / 2, y[i] - s / 2, s, s);
            }
        }
        ctx.fillStyle = CFG.lime;
        for (let i = 0; i < N; i++) {
            if (ex[i] > 0.15) {
                const s = Math.max(1.6, sz[i] * 0.85);
                ctx.fillRect(x[i] - s / 2, y[i] - s / 2, s, s);
            }
        }
        if (pin && performance.now() - lastMove < 1600) {
            ctx.strokeStyle = 'rgba(198,255,61,.55)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(px, py, CFG.radius, 0, Math.PI * 2);
            ctx.stroke();
        }
    }

    let last = performance.now(), raf = 0, visible = true;
    function loop(now) {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        step(dt);
        draw(false);
        raf = visible ? requestAnimationFrame(loop) : 0;
    }

    function settle() {
        for (let i = 0; i < N; i++) { x[i] = hx[i]; y[i] = hy[i]; vx[i] = vy[i] = 0; ex[i] = 0; }
        draw(true);
    }

    function start() {
        cancelAnimationFrame(raf);
        layout();
        if (reduce.matches) { settle(); return; }
        // Intro: swarm in from a scattered cloud
        for (let i = 0; i < N; i++) {
            x[i] = Math.random() * W; y[i] = Math.random() * H;
            vx[i] = vy[i] = 0; ex[i] = 0.5 + Math.random() * 0.4;
        }
        last = performance.now();
        raf = requestAnimationFrame(loop);
    }

    // Pause the simulation while the hero is scrolled out of view
    new IntersectionObserver(entries => {
        visible = entries[0].isIntersecting;
        if (visible && !raf && !reduce.matches) { last = performance.now(); raf = requestAnimationFrame(loop); }
    }).observe(cv);

    new ResizeObserver(() => {
        if (Math.abs(cv.clientWidth - W) > 2 || Math.abs(cv.clientHeight - H) > 2) {
            layout();
            if (reduce.matches) settle();
        }
    }).observe(cv);

    reduce.addEventListener('change', start);
    start();
}
