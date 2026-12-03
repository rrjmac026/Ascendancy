import { useEffect, useRef, useState } from 'react';
import type { ConflictDetail, ConflictFeedItem } from '@/types/game';

type Side = 'attacker' | 'defender';
type P = [number, number];

type Props = {
    conflict: ConflictDetail;
    feed: ConflictFeedItem[];
    active: boolean;
    mySide: Side | null;
    punch?: number;
};

const W = 800;
const H = 400;
const SIDES: Side[] = ['attacker', 'defender'];
const COLOR: Record<Side, string> = { attacker: '#f87171', defender: '#38bdf8' };
const BASE: Record<Side, P> = { attacker: [60, 200], defender: [740, 200] };
const MAX_DOTS = 40;

/** Three lanes from the attacker base (left) to the defender base (right). */
const LANES: P[][] = [
    [[60, 200], [110, 95], [260, 55], [400, 52], [540, 55], [690, 95], [740, 200]],
    [[60, 200], [220, 215], [400, 188], [580, 215], [740, 200]],
    [[60, 200], [110, 305], [260, 345], [400, 348], [540, 345], [690, 305], [740, 200]],
];

const LANE_INFO = LANES.map((pts) => {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { pts, cum, total: cum[cum.length - 1] };
});

/** Point on a lane. s runs 0 (attacker base) to 1 (defender base); off pushes sideways. */
function at(lane: number, s: number, off = 0) {
    const { pts, cum, total } = LANE_INFO[lane];
    const d = Math.min(1, Math.max(0, s)) * total;
    let i = 1;
    while (i < pts.length - 1 && cum[i] < d) i++;
    const len = cum[i] - cum[i - 1] || 1;
    const f = (d - cum[i - 1]) / len;
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const dx = (x1 - x0) / len;
    const dy = (y1 - y0) / len;
    return { x: x0 + (x1 - x0) * f - dy * off, y: y0 + (y1 - y0) * f + dx * off };
}

function frontierFor(a: number, d: number) {
    if (a > 0 && d > 0) return 0.5 + (a / (a + d) - 0.5) * 0.5;
    if (a > 0) return 0.93;
    if (d > 0) return 0.07;
    return 0.5;
}

/* ---------- simulation ---------- */

type Dot = {
    id: number;
    side: Side;
    lane: number;
    s: number;
    off: number;
    born: number;
    seed: number;
    snap: boolean;
    engaged: boolean;
    killAt: number | null;
    dyingAt: number | null;
    hero?: string;
    struck?: boolean;
    doneAt?: number;
};
type Spark = { x: number; y: number; vx: number; vy: number; t: number; life: number; color: string; r: number };
type Ring = { x: number; y: number; t: number; life: number; color: string; max: number };
type Mark = { x: number; y: number; t: number };
type Label = { x: number; y: number; t: number; text: string; color: string };

type Sim = {
    time: number;
    dots: Dot[];
    sparks: Spark[];
    rings: Ring[];
    marks: Mark[];
    labels: Label[];
    nextId: number;
    frontier: number;
    peak: Record<Side, number>;
    troops: Record<Side, number>;
    baseDown: Side | null;
    pending: Side | null;
    boomAt: number | null;
    initial: boolean;
};

const newSim = (): Sim => ({
    time: 0,
    dots: [],
    sparks: [],
    rings: [],
    marks: [],
    labels: [],
    nextId: 1,
    frontier: 0.5,
    peak: { attacker: 0, defender: 0 },
    troops: { attacker: 0, defender: 0 },
    baseDown: null,
    pending: null,
    boomAt: null,
    initial: true,
});

function burst(s: Sim, x: number, y: number, color: string, n: number, speed = 60) {
    for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.4 + Math.random() * 0.8);
        s.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.5 + Math.random() * 0.4, color, r: 1.4 + Math.random() * 1.6 });
    }
}

function step(s: Sim, dt: number) {
    s.time += dt;
    const t = s.time;
    const A = s.troops.attacker;
    const D = s.troops.defender;
    const fighting = A > 0 && D > 0;
    s.frontier += (frontierFor(A, D) - s.frontier) * Math.min(1, dt * 0.9);

    // formation: each lane is a two-wide column behind the front line
    for (const side of SIDES) {
        for (let lane = 0; lane < 3; lane++) {
            const line = s.dots
                .filter((d) => d.side === side && d.lane === lane && !d.hero && d.dyingAt === null && t >= d.born)
                .sort((a, b) => a.born - b.born || a.id - b.id);
            line.forEach((d, r) => {
                const gap = 0.014 + Math.floor(r / 2) * 0.017;
                const target = Math.min(0.97, Math.max(0.03, side === 'attacker' ? s.frontier - gap : s.frontier + gap));
                d.off = ((r % 2) - 0.5) * 10;
                if (d.snap) {
                    d.s = target;
                    d.snap = false;
                } else {
                    d.s += Math.max(-0.09 * dt, Math.min(0.09 * dt, target - d.s));
                }
                d.engaged = fighting && r < 4 && Math.abs(target - d.s) < 0.02;
            });
        }
    }

    // heroes: players striking
    for (const d of s.dots) {
        if (!d.hero || d.dyingAt !== null) continue;
        const target = d.side === 'attacker' ? s.frontier - 0.035 : s.frontier + 0.035;
        d.s += Math.max(-0.4 * dt, Math.min(0.4 * dt, target - d.s));
        if (!d.struck && Math.abs(target - d.s) < 0.012) {
            d.struck = true;
            d.doneAt = t + 1.3;
            const p = at(d.lane, d.s);
            burst(s, p.x, p.y, '#fde047', 16, 90);
            s.rings.push({ x: p.x, y: p.y, t: 0, life: 0.6, color: COLOR[d.side], max: 30 });
            s.labels.push({ x: p.x, y: p.y - 14, t: 0, text: `⚔ ${d.hero}`, color: '#fcd34d' });
        }
        if (d.doneAt !== undefined && t >= d.doneAt) d.dyingAt = t;
    }

    // scheduled deaths
    for (const d of s.dots) {
        if (d.killAt !== null && d.dyingAt === null && t >= d.killAt) {
            d.dyingAt = t;
            const p = at(d.lane, d.s, d.off);
            burst(s, p.x, p.y, COLOR[d.side], 8, 50);
            s.marks.push({ x: p.x, y: p.y, t: 0 });
        }
    }
    s.dots = s.dots.filter((d) => d.dyingAt === null || t - d.dyingAt < 0.7);

    // clash sparks along every lane where both sides stand
    if (fighting) {
        for (let lane = 0; lane < 3; lane++) {
            const both = SIDES.every((side) => s.dots.some((d) => d.lane === lane && d.side === side && d.engaged));
            if (!both) continue;
            if (Math.random() < dt * 12) {
                const p = at(lane, s.frontier, (Math.random() - 0.5) * 14);
                burst(s, p.x, p.y, Math.random() < 0.5 ? '#fde047' : '#ffffff', 3, 45);
            }
            if (Math.random() < dt * 0.9) {
                const p = at(lane, s.frontier);
                s.rings.push({ x: p.x, y: p.y, t: 0, life: 0.5, color: '#ffffff', max: 12 });
            }
        }
    }

    // an army with nobody left to fight hammers the enemy base
    if (!s.baseDown && !s.pending) {
        if (A > 0 && D === 0 && Math.random() < dt * 8) burst(s, BASE.defender[0] + (Math.random() - 0.5) * 30, BASE.defender[1] + (Math.random() - 0.5) * 30, '#fde047', 2, 40);
        if (D > 0 && A === 0 && Math.random() < dt * 8) burst(s, BASE.attacker[0] + (Math.random() - 0.5) * 30, BASE.attacker[1] + (Math.random() - 0.5) * 30, '#fde047', 2, 40);
    }

    // base explosion
    if (s.pending && s.boomAt !== null && t >= s.boomAt) {
        const [bx, by] = BASE[s.pending];
        burst(s, bx, by, '#fb923c', 40, 110);
        burst(s, bx, by, '#fde047', 24, 80);
        for (let i = 0; i < 3; i++) s.rings.push({ x: bx, y: by, t: -i * 0.18, life: 0.9, color: '#fb923c', max: 60 + i * 18 });
        s.baseDown = s.pending;
        s.pending = null;
    }

    // smoke over the ruins, fireworks over the winner
    if (s.baseDown) {
        const [bx, by] = BASE[s.baseDown];
        if (Math.random() < dt * 10) s.sparks.push({ x: bx + (Math.random() - 0.5) * 24, y: by, vx: (Math.random() - 0.5) * 8, vy: -22, t: 0, life: 1.4, color: '#78716c', r: 3 });
        const winner: Side = s.baseDown === 'attacker' ? 'defender' : 'attacker';
        if (Math.random() < dt * 1.6) {
            const colors = ['#fde047', '#f472b6', '#34d399', '#60a5fa'];
            burst(s, BASE[winner][0] + (Math.random() - 0.5) * 90, BASE[winner][1] + (Math.random() - 0.5) * 90, colors[Math.floor(Math.random() * colors.length)], 16, 70);
        }
    }

    for (const p of s.sparks) {
        p.t += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.96;
    }
    s.sparks = s.sparks.filter((p) => p.t < p.life).slice(-500);
    s.rings.forEach((r) => (r.t += dt));
    s.rings = s.rings.filter((r) => r.t < r.life);
    s.marks.forEach((m) => (m.t += dt));
    s.marks = s.marks.filter((m) => m.t < 4);
    s.labels.forEach((l) => {
        l.t += dt;
        l.y -= 16 * dt;
    });
    s.labels = s.labels.filter((l) => l.t < 1.6);
}

/* ---------- drawing ---------- */

function rng(seed: number) {
    let x = seed;
    return () => {
        x = (x * 1664525 + 1013904223) % 4294967296;
        return x / 4294967296;
    };
}

/** The map itself never changes, so it is painted once and reused every frame. */
function paintBackground(c: CanvasRenderingContext2D) {
    c.setTransform(2, 0, 0, 2, 0, 0);
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0c1f17');
    g.addColorStop(1, '#10261b');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);

    c.strokeStyle = 'rgba(255,255,255,0.035)';
    c.lineWidth = 1;
    for (let x = 0; x <= W; x += 40) {
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x, H);
        c.stroke();
    }
    for (let y = 0; y <= H; y += 40) {
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(W, y);
        c.stroke();
    }

    // river through the middle
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(400, -10);
    c.bezierCurveTo(470, 120, 330, 280, 400, 410);
    c.strokeStyle = '#14456b';
    c.lineWidth = 44;
    c.stroke();
    c.strokeStyle = '#1b6aa0';
    c.lineWidth = 34;
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.14)';
    c.lineWidth = 2;
    c.setLineDash([10, 14]);
    c.stroke();
    c.setLineDash([]);

    // trees, kept off the lanes and the bases
    const rand = rng(7);
    const samples: P[] = [];
    LANES.forEach((_, lane) => {
        for (let k = 0; k <= 60; k++) {
            const p = at(lane, k / 60);
            samples.push([p.x, p.y]);
        }
    });
    for (let n = 0; n < 220; n++) {
        const x = rand() * W;
        const y = rand() * H;
        if (Math.abs(x - 400) < 34) continue;
        if (samples.some(([sx, sy]) => Math.hypot(sx - x, sy - y) < 26)) continue;
        if (SIDES.some((side) => Math.hypot(BASE[side][0] - x, BASE[side][1] - y) < 52)) continue;
        const r = 5 + rand() * 6;
        c.fillStyle = 'rgba(0,0,0,0.25)';
        c.beginPath();
        c.ellipse(x + 2, y + r * 0.7, r, r * 0.45, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#14532d';
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#166534';
        c.beginPath();
        c.arc(x - r * 0.25, y - r * 0.3, r * 0.55, 0, Math.PI * 2);
        c.fill();
    }

    // lanes
    c.lineJoin = 'round';
    LANES.forEach((pts) => {
        c.beginPath();
        pts.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
        c.strokeStyle = '#3b3326';
        c.lineWidth = 22;
        c.stroke();
        c.strokeStyle = 'rgba(180,150,100,0.35)';
        c.lineWidth = 2;
        c.setLineDash([6, 9]);
        c.stroke();
        c.setLineDash([]);
    });

    // bridges where the lanes cross the river
    for (let lane = 0; lane < 3; lane++) {
        const p = at(lane, 0.5);
        c.fillStyle = '#7c5a36';
        c.fillRect(p.x - 32, p.y - 9, 64, 18);
        c.strokeStyle = '#4a3420';
        c.lineWidth = 2;
        c.strokeRect(p.x - 32, p.y - 9, 64, 18);
    }

    // towers (decoration)
    for (let lane = 0; lane < 3; lane++) {
        [0.2, 0.8].forEach((s) => {
            const p = at(lane, s, lane === 1 ? -20 : 18);
            const col = s < 0.5 ? COLOR.attacker : COLOR.defender;
            c.fillStyle = '#1f2937';
            c.strokeStyle = col;
            c.lineWidth = 2;
            c.beginPath();
            c.roundRect(p.x - 6, p.y - 6, 12, 12, 3);
            c.fill();
            c.stroke();
            c.fillStyle = col;
            c.beginPath();
            c.arc(p.x, p.y, 2, 0, Math.PI * 2);
            c.fill();
        });
    }

    // the middle ground
    c.strokeStyle = 'rgba(255,255,255,0.12)';
    c.lineWidth = 2;
    c.setLineDash([5, 7]);
    c.beginPath();
    c.arc(400, 200, 48, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);

    // fog of war around the edges
    const v = c.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
    v.addColorStop(0, 'rgba(2,6,23,0)');
    v.addColorStop(1, 'rgba(2,6,23,0.7)');
    c.fillStyle = v;
    c.fillRect(0, 0, W, H);
}

function drawBase(c: CanvasRenderingContext2D, s: Sim, side: Side) {
    const [x, y] = BASE[side];
    const col = COLOR[side];
    const R = 24;
    c.save();
    c.translate(x, y);
    c.beginPath();
    for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + Math.PI / 6;
        const px = Math.cos(a) * R;
        const py = Math.sin(a) * R;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
    }
    c.closePath();

    if (s.baseDown === side) {
        c.fillStyle = '#1c1917';
        c.fill();
        c.strokeStyle = '#44403c';
        c.lineWidth = 3;
        c.stroke();
        c.strokeStyle = '#292524';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(-14, -8);
        c.lineTo(2, 2);
        c.lineTo(-4, 14);
        c.moveTo(10, -12);
        c.lineTo(4, 0);
        c.stroke();
        const glow = c.createRadialGradient(0, 0, 2, 0, 0, R);
        glow.addColorStop(0, `rgba(251,146,60,${0.45 + 0.2 * Math.sin(s.time * 8)})`);
        glow.addColorStop(1, 'rgba(251,146,60,0)');
        c.fillStyle = glow;
        c.fillRect(-R, -R, R * 2, R * 2);
    } else {
        c.shadowColor = col;
        c.shadowBlur = 16;
        c.fillStyle = '#0f172a';
        c.fill();
        c.strokeStyle = col;
        c.lineWidth = 3;
        c.stroke();
        c.shadowBlur = 0;
        c.globalAlpha = 0.35 + 0.2 * Math.sin(s.time * 2);
        c.fillStyle = col;
        c.beginPath();
        c.arc(0, 0, 9, 0, Math.PI * 2);
        c.fill();
    }
    c.restore();
}

function draw(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, bg: HTMLCanvasElement, s: Sim) {
    const k = canvas.width / W;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.globalAlpha = 1;
    ctx.drawImage(bg, 0, 0, W, H);

    // death marks
    ctx.textAlign = 'center';
    ctx.font = '11px sans-serif';
    for (const m of s.marks) {
        ctx.globalAlpha = Math.max(0, 0.7 * (1 - m.t / 4));
        ctx.fillStyle = '#e5e7eb';
        ctx.fillText('✕', m.x, m.y + 4);
    }
    ctx.globalAlpha = 1;

    SIDES.forEach((side) => drawBase(ctx, s, side));

    for (const r of s.rings) {
        if (r.t < 0) continue;
        const f = r.t / r.life;
        ctx.globalAlpha = 1 - f;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.max * f, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // dots, heroes last so they sit on top
    const ordered = [...s.dots].sort((a, b) => Number(!!a.hero) - Number(!!b.hero));
    for (const d of ordered) {
        if (s.time < d.born) continue;
        const wob = d.engaged ? Math.sin(s.time * 11 + d.seed) * 0.006 : 0;
        const p = at(d.lane, d.s + wob, d.hero ? 0 : d.off);
        let r = d.hero ? 7 : 4;
        let alpha = 1;
        let fill = COLOR[d.side];
        if (d.dyingAt !== null) {
            const f = (s.time - d.dyingAt) / 0.7;
            r *= 1 + f * 1.2;
            alpha = 1 - f;
            if (f < 0.3) fill = '#ffffff';
        } else if (d.engaged && Math.sin(s.time * 25 + d.seed) > 0.8) {
            fill = '#ffffff';
        }
        ctx.globalAlpha = Math.max(0, alpha);
        if (d.hero) {
            ctx.shadowColor = COLOR[d.side];
            ctx.shadowBlur = 14;
        }
        ctx.fillStyle = fill;
        ctx.strokeStyle = d.hero ? '#ffffff' : 'rgba(2,6,23,0.8)';
        ctx.lineWidth = d.hero ? 2 : 1.2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        if (d.hero && d.dyingAt === null) {
            ctx.font = 'bold 9px sans-serif';
            ctx.lineWidth = 3;
            ctx.strokeStyle = '#020617';
            ctx.strokeText(d.hero, p.x, p.y - 11);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(d.hero, p.x, p.y - 11);
        }
    }
    ctx.globalAlpha = 1;

    for (const p of s.sparks) {
        ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.font = 'bold 12px sans-serif';
    for (const l of s.labels) {
        ctx.globalAlpha = Math.max(0, 1 - l.t / 1.6);
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#020617';
        ctx.strokeText(l.text, l.x, l.y);
        ctx.fillStyle = l.color;
        ctx.fillText(l.text, l.x, l.y);
    }
    ctx.globalAlpha = 1;

    ctx.font = 'bold 11px sans-serif';
    SIDES.forEach((side) => {
        const [bx, by] = BASE[side];
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#020617';
        ctx.strokeText(`🪖 ${s.troops[side]}`, bx, by + 44);
        ctx.fillStyle = COLOR[side];
        ctx.fillText(`🪖 ${s.troops[side]}`, bx, by + 44);
    });
}

/* ---------- component ---------- */

export default function BattleArena({ conflict, feed, active }: Props) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const sim = useRef<Sim>(newSim());
    const seen = useRef<number | null>(null);
    const [scale, setScale] = useState(1);

    // What the war looks like right now. Once it is over, the loser is wiped out and the winner keeps its survivors.
    const summary = conflict.summary;
    const resolved = conflict.phase === 'resolved';
    let aT = conflict.attacker.troops;
    let dT = conflict.defender.troops;
    let loser: Side | null = null;
    if (resolved && summary) {
        aT = summary.outcome === 'defender_victory' ? 0 : summary.attacker_troops_left;
        dT = summary.outcome === 'attacker_victory' ? 0 : summary.defender_troops_left;
        loser = summary.outcome === 'attacker_victory' ? 'defender' : summary.outcome === 'defender_victory' ? 'attacker' : null;
    }

    // the animation loop
    useEffect(() => {
        const el = canvas.current;
        const ctx = el?.getContext('2d');
        if (!el || !ctx) return;

        const bg = document.createElement('canvas');
        bg.width = W * 2;
        bg.height = H * 2;
        const bgCtx = bg.getContext('2d');
        if (bgCtx) paintBackground(bgCtx);

        const resize = () => {
            const dpr = Math.min(2, window.devicePixelRatio || 1);
            const width = Math.max(1, Math.round(el.getBoundingClientRect().width * dpr));
            el.width = width;
            el.height = Math.round(width / 2);
        };
        resize();
        const ro = new ResizeObserver(resize);
        ro.observe(el);

        let raf = 0;
        let last = performance.now();
        const frame = (now: number) => {
            const dt = Math.min(0.1, (now - last) / 1000);
            last = now;
            step(sim.current, dt);
            draw(ctx, el, bg, sim.current);
            raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);

        return () => {
            cancelAnimationFrame(raf);
            ro.disconnect();
        };
    }, []);

    // Troop counts from the server decide how many dots stand and how many die.
    useEffect(() => {
        const s = sim.current;
        const first = s.initial;
        s.initial = false;
        s.troops = { attacker: aT, defender: dT };
        if (first) s.frontier = frontierFor(aT, dT);

        const per: Record<Side, number> = { attacker: 1, defender: 1 };
        SIDES.forEach((side) => {
            const troops = side === 'attacker' ? aT : dT;
            s.peak[side] = Math.max(s.peak[side], troops);
            per[side] = Math.max(1, Math.ceil(s.peak[side] / MAX_DOTS));
            const want = Math.ceil(troops / per[side]);
            const staying = s.dots.filter((d) => d.side === side && !d.hero && d.dyingAt === null && d.killAt === null);

            if (want > staying.length) {
                for (let i = 0; i < want - staying.length; i++) {
                    const counts = [0, 1, 2].map((lane) => s.dots.filter((d) => d.side === side && d.lane === lane).length);
                    const lane = counts.indexOf(Math.min(...counts));
                    s.dots.push({
                        id: s.nextId++,
                        side,
                        lane,
                        s: side === 'attacker' ? 0.03 : 0.97,
                        off: 0,
                        born: first ? 0 : s.time + i * 0.25,
                        seed: Math.random() * 100,
                        snap: first,
                        engaged: false,
                        killAt: null,
                        dyingAt: null,
                    });
                }
            } else if (want < staying.length) {
                const n = staying.length - want;
                const gap = Math.min(0.5, 2.2 / n);
                staying
                    .sort((a, b) => (side === 'attacker' ? b.s - a.s : a.s - b.s))
                    .slice(0, n)
                    .forEach((d, i) => (d.killAt = s.time + 0.15 + i * gap));
            }
        });
        setScale(Math.max(per.attacker, per.defender));

        if (loser && s.baseDown === null && s.pending === null) {
            if (first) {
                s.baseDown = loser;
            } else {
                s.pending = loser;
                s.boomAt = s.time + 1.6;
            }
        }
    }, [aT, dT, loser]);

    // New fights and battle rounds from the feed: heroes dash in, rounds flash, casualties float up.
    useEffect(() => {
        const top = feed.reduce((m, e) => Math.max(m, e.id), 0);
        if (seen.current === null) {
            seen.current = top; // do not replay old events on page load
            return;
        }
        const last = seen.current;
        seen.current = Math.max(last, top);

        feed.filter((e) => e.id > last)
            .sort((a, b) => a.id - b.id)
            .slice(-8)
            .forEach((e, i) =>
                setTimeout(() => {
                    const s = sim.current;
                    if (e.kind === 'fight' && e.side) {
                        s.dots.push({
                            id: s.nextId++,
                            side: e.side,
                            lane: 1,
                            s: e.side === 'attacker' ? 0.03 : 0.97,
                            off: 0,
                            born: s.time,
                            seed: Math.random() * 100,
                            snap: false,
                            engaged: false,
                            killAt: null,
                            dyingAt: null,
                            hero: e.character_name ?? 'Fighter',
                        });
                    } else {
                        for (let lane = 0; lane < 3; lane++) {
                            const p = at(lane, s.frontier);
                            s.rings.push({ x: p.x, y: p.y, t: 0, life: 0.7, color: '#fde047', max: 26 });
                        }
                    }
                    const a = at(1, s.frontier - 0.05, -14);
                    const d = at(1, s.frontier + 0.05, -14);
                    if (e.attacker_lost > 0) s.labels.push({ x: a.x, y: a.y, t: 0, text: `-${e.attacker_lost} 🪖`, color: '#fca5a5' });
                    if (e.defender_lost > 0) s.labels.push({ x: d.x, y: d.y, t: 0, text: `-${e.defender_lost} 🪖`, color: '#7dd3fc' });
                }, i * 450),
            );
    }, [feed]);

    const outcome = resolved ? summary?.outcome : null;

    return (
        <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-slate-950 p-4">
            <style>{`@keyframes arena-banner{0%{opacity:0;transform:scale(.6)}60%{opacity:1;transform:scale(1.08)}100%{opacity:1;transform:scale(1)}}`}</style>

            <div className="mb-2 flex items-center justify-between">
                <h2 className="text-lg font-semibold">Battlefield</h2>
                <span className="text-xs text-slate-500">{conflict.district}</span>
            </div>

            <div className="relative">
                <canvas ref={canvas} className="block aspect-[2/1] w-full rounded-lg" role="img" aria-label={`${conflict.attacker.name} versus ${conflict.defender.name}`} />

                {outcome && (
                    <div className="pointer-events-none absolute inset-0 grid place-items-center">
                        <div
                            className="rounded-2xl border-2 border-amber-400 bg-slate-950/90 px-6 py-3 text-center shadow-[0_0_40px_-8px_#ffa90a] opacity-0"
                            style={{ animation: 'arena-banner .7s ease-out 1.8s forwards' }}
                        >
                            <p className="text-2xl font-extrabold text-amber-400">
                                {outcome === 'stalemate' ? '🤝 Stalemate' : `🏆 ${conflict.winner_name ?? 'Victory'} wins!`}
                            </p>
                            <p className="text-xs text-slate-400">{conflict.district}</p>
                        </div>
                    </div>
                )}
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-red-300">🔴 {conflict.attacker.name}</span>
                <span className="text-slate-500">
                    {resolved ? 'The war is over.' : active ? 'Live: every dot is a troop on the ground.' : 'Armies are getting ready.'}
                    {scale > 1 ? ` 1 dot = ${scale} troops.` : ''} The big glowing dot is a player striking.
                </span>
                <span className="font-semibold text-sky-300">{conflict.defender.name} 🔵</span>
            </div>
        </div>
    );
}