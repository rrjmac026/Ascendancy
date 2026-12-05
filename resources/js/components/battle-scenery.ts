import * as THREE from 'three';

export type Scenery = { tick(t: number): void };

const RED = 0xff3b5c;
const BLUE = 0x2fa8ff;
const GOLD = 0xfbbf24;
const VIOLET = 0xa855f7;
const CYAN = 0x22d3ee;

const css = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

let seed = 11;
const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
};

/* ---------- materials & procedural textures ---------- */

const rock = (color: number, emissive = 0x000000, ei = 0) =>
    new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: ei, roughness: 0.9, flatShading: true });

const glow = (color: number, opacity = 0.85) =>
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });

function makeCanvas(w: number, h: number) {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    return { cv, g: cv.getContext('2d') as CanvasRenderingContext2D };
}

function toTex(cv: HTMLCanvasElement, rx = 1, ry = 1) {
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    if (rx !== 1 || ry !== 1) {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(rx, ry);
    }
    return t;
}

function brickTex() {
    const { cv, g } = makeCanvas(256, 256);
    g.fillStyle = '#1c1940';
    g.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 8; row++) {
        const off = row % 2 ? 32 : 0;
        for (let x = -64; x < 256; x += 64) {
            g.fillStyle = `hsl(250, 30%, ${27 + rand() * 12}%)`;
            g.fillRect(x + off + 2, row * 32 + 2, 60, 28);
        }
    }
    return toTex(cv, 2, 2);
}

function windowTex(lit: string) {
    const { cv, g } = makeCanvas(128, 256);
    g.fillStyle = '#0c0924';
    g.fillRect(0, 0, 128, 256);
    for (let y = 8; y < 248; y += 16) {
        for (let x = 8; x < 120; x += 16) {
            g.fillStyle = rand() < 0.38 ? lit : '#17123a';
            g.fillRect(x, y, 8, 10);
        }
    }
    return toTex(cv);
}

const windowMat = (lit: string, amount = 0.9) => {
    const t = windowTex(lit);
    return new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: amount, roughness: 0.7 });
};

function gridTex() {
    const { cv, g } = makeCanvas(512, 512);
    g.fillStyle = '#081027';
    g.fillRect(0, 0, 512, 512);
    const rg = g.createRadialGradient(256, 256, 20, 256, 256, 360);
    rg.addColorStop(0, 'rgba(90,60,220,0.35)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i <= 512; i += 32) {
        const major = i % 128 === 0;
        g.strokeStyle = major ? 'rgba(34,211,238,0.95)' : 'rgba(99,102,241,0.4)';
        g.lineWidth = major ? 3 : 1;
        g.beginPath();
        g.moveTo(i, 0);
        g.lineTo(i, 512);
        g.moveTo(0, i);
        g.lineTo(512, i);
        g.stroke();
    }
    return toTex(cv, 2.6, 1.1);
}

function emblemTex(color: string, emoji: string) {
    const { cv, g } = makeCanvas(128, 384);
    const grd = g.createLinearGradient(0, 0, 0, 384);
    grd.addColorStop(0, color);
    grd.addColorStop(1, '#0a0720');
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(128, 0);
    g.lineTo(128, 320);
    g.lineTo(64, 384);
    g.lineTo(0, 320);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.lineWidth = 6;
    g.stroke();
    g.font = '64px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(emoji, 64, 150);
    return toTex(cv);
}

function bannerTex(lines: string[]) {
    const { cv, g } = makeCanvas(512, 256);
    const grd = g.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, '#5b21b6');
    grd.addColorStop(1, '#1e0b4a');
    g.fillStyle = grd;
    g.fillRect(0, 0, 512, 256);
    g.strokeStyle = '#c084fc';
    g.lineWidth = 10;
    g.strokeRect(8, 8, 496, 240);
    g.fillStyle = '#ffffff';
    g.shadowColor = '#c084fc';
    g.shadowBlur = 18;
    g.font = 'bold 64px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    lines.forEach((l, i) => g.fillText(l, 256, (256 / (lines.length + 1)) * (i + 1)));
    return toTex(cv);
}

function planetTex() {
    const { cv, g } = makeCanvas(256, 256);
    const grd = g.createLinearGradient(0, 0, 256, 256);
    grd.addColorStop(0, '#c4b5fd');
    grd.addColorStop(0.5, '#6d5bd0');
    grd.addColorStop(1, '#241552');
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 34; i++) {
        g.fillStyle = `rgba(255,255,255,${0.04 + rand() * 0.08})`;
        g.beginPath();
        g.ellipse(rand() * 256, rand() * 256, 20 + rand() * 60, 4 + rand() * 10, 0, 0, Math.PI * 2);
        g.fill();
    }
    return toTex(cv);
}

/* ---------- pieces ---------- */

function octagon(rx: number, rz: number, h: number, mat: THREE.Material, y: number, edge?: number) {
    const g = new THREE.Group();
    g.scale.set(rx, 1, rz);
    const geo = new THREE.CylinderGeometry(1, 1, h, 8);
    const m = new THREE.Mesh(geo, mat);
    m.rotation.y = Math.PI / 8;
    g.add(m);
    if (edge !== undefined) {
        const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: edge }));
        e.rotation.y = Math.PI / 8;
        g.add(e);
    }
    g.position.y = y;
    return g;
}

function crown(scale: number) {
    const g = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color: GOLD, emissive: GOLD, emissiveIntensity: 1.4, roughness: 0.3, side: THREE.DoubleSide });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2, 0.9, 10, 1, true), m);
    band.position.y = 0.45;
    g.add(band);
    for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const c = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.8, 6), m);
        c.position.set(Math.cos(a) * 1.85, 1.6, Math.sin(a) * 1.85);
        g.add(c);
    }
    g.scale.setScalar(scale);
    return g;
}

/** Walls around the octagon edge, with a neon strip on top. */
function rimWall(scene: THREE.Scene, rx: number, rz: number, wall: THREE.Material) {
    const v: THREE.Vector3[] = [];
    for (let i = 0; i < 8; i++) {
        const a = Math.PI / 8 + (i * Math.PI) / 4;
        v.push(new THREE.Vector3(Math.sin(a) * rx, 0, Math.cos(a) * rz));
    }
    const neon = new THREE.MeshBasicMaterial({ color: CYAN });
    for (let i = 0; i < 8; i++) {
        const p = v[i];
        const q = v[(i + 1) % 8];
        const len = Math.hypot(q.x - p.x, q.z - p.z);
        const rot = -Math.atan2(q.z - p.z, q.x - p.x);
        const mid = new THREE.Vector3().addVectors(p, q).multiplyScalar(0.5);
        const w = new THREE.Mesh(new THREE.BoxGeometry(len, 2.4, 1.6), wall);
        w.position.set(mid.x, 1.2, mid.z);
        w.rotation.y = rot;
        const n = new THREE.Mesh(new THREE.BoxGeometry(len, 0.15, 0.3), neon);
        n.position.set(mid.x, 2.5, mid.z);
        n.rotation.y = rot;
        scene.add(w, n);
    }
}

function castle(scene: THREE.Scene, s: number, color: number, brick: THREE.Texture, emoji: string) {
    const g = new THREE.Group();
    g.position.set(s * 66, 0, -2);
    const inner = -s; // direction facing the arena
    const c = css(color);
    const wall = new THREE.MeshStandardMaterial({ map: brick, emissive: color, emissiveIntensity: 0.08, roughness: 0.85 });
    const towerMat = windowMat(c, 1.1);
    const roof = rock(0x0d0b22, color, 1.1);
    const neonBasic = new THREE.MeshBasicMaterial({ color });

    const keepGeo = new THREE.BoxGeometry(16, 20, 30);
    const keep = new THREE.Mesh(keepGeo, wall);
    keep.position.y = 10;
    const trim = new THREE.LineSegments(new THREE.EdgesGeometry(keepGeo), new THREE.LineBasicMaterial({ color }));
    trim.position.y = 10;
    g.add(keep, trim);

    const mer = new THREE.BoxGeometry(1.6, 1.6, 1.8);
    for (let z = -13; z <= 13; z += 3.2) {
        for (const dx of [-7.2, 7.2]) {
            const m = new THREE.Mesh(mer, wall);
            m.position.set(dx, 20.8, z);
            g.add(m);
        }
    }

    const towerGeo = new THREE.CylinderGeometry(2.9, 3.3, 28, 10);
    const capGeo = new THREE.ConeGeometry(3.8, 6, 10);
    const bandGeo = new THREE.TorusGeometry(3.1, 0.14, 6, 24);
    const spireGeo = new THREE.CylinderGeometry(0.08, 0.08, 4, 4);
    for (const dz of [-15, 15]) {
        for (const dx of [-8, 8]) {
            const t = new THREE.Mesh(towerGeo, towerMat);
            t.position.set(dx, 14, dz);
            const band = new THREE.Mesh(bandGeo, neonBasic);
            band.rotation.x = Math.PI / 2;
            band.position.set(dx, 23, dz);
            const cap = new THREE.Mesh(capGeo, roof);
            cap.position.set(dx, 31, dz);
            const spire = new THREE.Mesh(spireGeo, neonBasic);
            spire.position.set(dx, 36, dz);
            g.add(t, band, cap, spire);
        }
    }

    // glowing bands, banners and the gate on the arena-facing wall
    for (const y of [5, 11, 17]) {
        const b = new THREE.Mesh(new THREE.PlaneGeometry(28, 0.35), glow(color, 0.8));
        b.position.set(inner * 8.05, y, 0);
        b.rotation.y = (inner * Math.PI) / 2;
        g.add(b);
    }
    const bt = emblemTex(c, emoji);
    for (const z of [-9, 9]) {
        const b = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 9.6), new THREE.MeshBasicMaterial({ map: bt, transparent: true, side: THREE.DoubleSide }));
        b.position.set(inner * 8.2, 12, z);
        b.rotation.y = (inner * Math.PI) / 2;
        g.add(b);
    }
    const gate = new THREE.Mesh(new THREE.PlaneGeometry(5, 8), glow(color, 0.55));
    gate.position.set(inner * 8.1, 4, 0);
    gate.rotation.y = (inner * Math.PI) / 2;
    g.add(gate);

    const stairMat = rock(0x241a4a, color, 0.5);
    for (let i = 0; i < 4; i++) {
        const h = (4 - i) * 0.5;
        const st = new THREE.Mesh(new THREE.BoxGeometry(1.5, h, 9), stairMat);
        st.position.set(inner * (9 + i * 1.5), h / 2, 0);
        g.add(st);
    }
    const flame = new THREE.MeshBasicMaterial({ color: 0xffb347 });
    for (const z of [-3.4, 3.4]) {
        const f = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 8), flame);
        f.position.set(inner * 8.6, 7.5, z);
        g.add(f);
    }

    const l = new THREE.PointLight(color, 400, 80, 2);
    l.position.set(inner * 12, 12, 0);
    g.add(l);
    scene.add(g);
}

function dome(scene: THREE.Scene, x: number, color: number, spin: { o: THREE.Object3D; speed: number }[]) {
    const g = new THREE.Group();
    g.position.set(x, 0, 0);
    const half = new THREE.SphereGeometry(6.6, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    const shell = new THREE.Mesh(half, glow(color, 0.1));
    const wire = new THREE.Mesh(half, new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
    g.add(shell, wire);
    spin.push({ o: wire, speed: 0.15 });
    for (const [r, y] of [[6.6, 0.12], [5.2, 0.12]] as const) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.5, r, 56), glow(color, 0.9));
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = y;
        g.add(ring);
    }
    scene.add(g);
}

/* ---------- the whole set ---------- */

export function addScenery(scene: THREE.Scene): Scenery {
    seed = 11;
    const spin: { o: THREE.Object3D; speed: number }[] = [];
    const bob: { o: THREE.Object3D; y: number; p: number }[] = [];
    const brick = brickTex();
    const brickMat = new THREE.MeshStandardMaterial({ map: brick, emissive: VIOLET, emissiveIntensity: 0.07, roughness: 0.85 });

    // sky, fog
    const sky = makeCanvas(2, 256);
    const grad = sky.g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#05020f');
    grad.addColorStop(0.45, '#1a0b3d');
    grad.addColorStop(0.8, '#51187a');
    grad.addColorStop(1, '#a03397');
    sky.g.fillStyle = grad;
    sky.g.fillRect(0, 0, 2, 256);
    scene.background = toTex(sky.cv);
    scene.fog = new THREE.FogExp2(0x1a0b3d, 0.0046);

    // planet with a ring
    const planet = new THREE.Mesh(new THREE.SphereGeometry(30, 40, 28), new THREE.MeshBasicMaterial({ map: planetTex(), fog: false }));
    planet.position.set(-95, 85, -210);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(38, 32, 24), new THREE.MeshBasicMaterial({ color: 0x8b6bff, transparent: true, opacity: 0.16, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.position.copy(planet.position);
    const pring = new THREE.Mesh(new THREE.RingGeometry(40, 54, 72), new THREE.MeshBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.25, side: THREE.DoubleSide, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
    pring.position.copy(planet.position);
    pring.rotation.set(Math.PI / 2.3, 0.3, 0);
    scene.add(planet, halo, pring);

    // far skyline
    const cityA = windowMat('#c084fc', 1);
    const cityB = windowMat('#38bdf8', 1);
    const tip = new THREE.MeshBasicMaterial({ color: 0xff3b8d });
    for (let i = 0; i < 46; i++) {
        const a = -Math.PI * (0.04 + rand() * 0.92);
        const r = 140 + rand() * 70;
        const h = 28 + rand() * 75;
        const w = 8 + rand() * 11;
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), rand() < 0.5 ? cityA : cityB);
        b.position.set(Math.cos(a) * r, h / 2 - 26, Math.sin(a) * r);
        scene.add(b);
        if (rand() < 0.5) {
            const t = new THREE.Mesh(new THREE.ConeGeometry(w * 0.25, 9, 5), tip);
            t.position.set(b.position.x, h - 26 + 4.5, b.position.z);
            scene.add(t);
        }
    }

    // light
    scene.add(new THREE.HemisphereLight(0x9a7bff, 0x1a0b3d, 1.0));
    const key = new THREE.DirectionalLight(0x8fb4ff, 1.5);
    key.position.set(-30, 90, 60);
    scene.add(key);
    const pink = new THREE.PointLight(0xc026d3, 500, 130, 2);
    pink.position.set(0, 30, -40);
    const cyan = new THREE.PointLight(CYAN, 260, 90, 2);
    cyan.position.set(0, 14, 24);
    const gold = new THREE.PointLight(GOLD, 220, 40, 2);
    gold.position.set(0, 6, 0);
    scene.add(pink, cyan, gold);

    // island: grass ledge, rock underside
    scene.add(octagon(82, 52, 0.5, rock(0x0f2f20, 0x0a5a30, 0.4), -0.6));
    const under = new THREE.Group();
    under.scale.set(82, 26, 52);
    const underMesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.5, 1, 8), rock(0x180f33, 0x2a0f55, 0.25));
    underMesh.rotation.y = Math.PI / 8;
    under.add(underMesh);
    under.position.y = -13.9;
    scene.add(under);

    // arena floor: dark metal + neon grid
    scene.add(octagon(60, 38, 0.8, new THREE.MeshStandardMaterial({ color: 0x0c1330, emissive: 0x0a1230, emissiveIntensity: 0.4, roughness: 0.5, metalness: 0.3 }), -0.4, CYAN));
    scene.add(octagon(55, 34, 0.1, new THREE.MeshBasicMaterial({ visible: false }), 0.02, VIOLET));
    const gt = gridTex();
    const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(88, 36),
        new THREE.MeshStandardMaterial({ map: gt, emissiveMap: gt, emissive: 0xffffff, emissiveIntensity: 0.75, roughness: 0.45, metalness: 0.2 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.03;
    scene.add(floor);
    rimWall(scene, 60, 38, brickMat);

    // glowing lanes
    for (const z of [-9, 0, 9]) {
        const strip = new THREE.Mesh(new THREE.PlaneGeometry(72, 2.8), glow(CYAN, 0.1));
        strip.rotation.x = -Math.PI / 2;
        strip.position.set(0, 0.06, z);
        scene.add(strip);
        for (const dz of [-1.4, 1.4]) {
            const line = new THREE.Mesh(new THREE.PlaneGeometry(72, 0.14), glow(CYAN, 0.75));
            line.rotation.x = -Math.PI / 2;
            line.position.set(0, 0.07, z + dz);
            scene.add(line);
        }
    }

    // centre: flat disc, gold rings, light beam, floating crown
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(6, 6.2, 0.12, 40), new THREE.MeshStandardMaterial({ color: 0x1a1233, emissive: GOLD, emissiveIntensity: 0.18 }));
    disc.position.y = 0.06;
    scene.add(disc);
    for (const [r, w] of [[6.1, 0.5], [3.6, 0.3]] as const) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(r - w, r, 56), glow(GOLD, 0.95));
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.1;
        scene.add(ring);
    }
    const beamMat = glow(GOLD, 0.12);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 4, 16, 24, 1, true), beamMat);
    beam.position.y = 8;
    scene.add(beam);
    const midCrown = crown(1.2);
    midCrown.position.y = 4.5;
    scene.add(midCrown);
    const orbit = new THREE.Group();
    for (let i = 0; i < 3; i++) {
        const arc = new THREE.Mesh(new THREE.RingGeometry(7.2, 7.5, 32, 1, (i / 3) * Math.PI * 2, 1.4), glow(GOLD, 0.8));
        arc.rotation.x = -Math.PI / 2;
        orbit.add(arc);
    }
    orbit.position.y = 0.12;
    scene.add(orbit);
    spin.push({ o: orbit, speed: 0.5 });

    // faction domes + castles
    dome(scene, -36, RED, spin);
    dome(scene, 36, BLUE, spin);
    castle(scene, -1, RED, brick, '🌹');
    castle(scene, 1, BLUE, brick, '✊');

    // back fortress
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(110, 2, 24), rock(0x120d2b, VIOLET, 0.1));
    plinth.position.set(0, 0, -48);
    scene.add(plinth);
    const fortWin = windowMat('#c084fc', 1.1);
    const wallBox = new THREE.Mesh(new THREE.BoxGeometry(100, 10, 5), brickMat);
    wallBox.position.set(0, 6, -54);
    const keepBox = new THREE.Mesh(new THREE.BoxGeometry(18, 26, 12), fortWin);
    keepBox.position.set(0, 14, -52);
    scene.add(wallBox, keepBox);
    const capMat = rock(0x0d0b22, VIOLET, 1);
    for (const x of [-42, -26, -12, 12, 26, 42]) {
        const h = Math.abs(x) > 30 ? 18 : 24;
        const t = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3, h, 8), fortWin);
        t.position.set(x, h / 2 + 1, -52);
        const c = new THREE.Mesh(new THREE.ConeGeometry(3.4, 6, 8), capMat);
        c.position.set(x, h + 4, -52);
        scene.add(t, c);
    }
    const topCrown = crown(2.8);
    topCrown.position.set(0, 27.5, -52);
    scene.add(topCrown);
    const title = new THREE.Mesh(new THREE.PlaneGeometry(14, 7), new THREE.MeshBasicMaterial({ map: bannerTex(['THE ULTIMATE', 'BATTLE']) }));
    title.position.set(0, 14, -45.9);
    scene.add(title);
    for (const [x, c] of [[-12, RED], [12, BLUE]] as const) {
        const b = new THREE.Mesh(new THREE.PlaneGeometry(3, 11), glow(c, 0.7));
        b.position.set(x, 12, -45.9);
        scene.add(b);
    }
    const stairMat = rock(0x241a4a, VIOLET, 0.8);
    for (let i = 0; i < 4; i++) {
        const st = new THREE.Mesh(new THREE.BoxGeometry(10, 0.5, 1.4), stairMat);
        st.position.set(0, 0.85 - i * 0.25, -37 + i * 1.4);
        scene.add(st);
    }

    // rim towers
    const towerWin = windowMat('#a5b4fc', 1);
    for (const [x, z] of [[-26, -30], [26, -30], [-26, 30], [26, 30], [-52, 20], [52, 20], [-52, -20], [52, -20]]) {
        const t = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.6, 7, 8), towerWin);
        t.position.set(x, 3.5, z);
        const c = new THREE.Mesh(new THREE.ConeGeometry(1.9, 2.6, 8), capMat);
        c.position.set(x, 8.3, z);
        scene.add(t, c);
    }

    // pines around the ledge
    const treeCount = 150;
    const trees = new THREE.InstancedMesh(new THREE.ConeGeometry(1.3, 4.6, 6), rock(0x14532d, 0x0a5a30, 0.5), treeCount);
    const d = new THREE.Object3D();
    for (let i = 0; i < treeCount; i++) {
        const a = rand() * Math.PI * 2;
        const f = 0.78 + rand() * 0.17;
        const x = Math.cos(a) * 82 * f;
        const z = Math.sin(a) * 52 * f;
        const inArena = (x / 62) ** 2 + (z / 40) ** 2 < 1;
        const bad = inArena || z < -34 || (Math.abs(x) > 54 && Math.abs(z) < 18);
        d.position.set(bad ? 0 : x, bad ? -80 : 1.8, z);
        const sc = 0.8 + rand() * 1.2;
        d.scale.set(sc, sc, sc);
        d.updateMatrix();
        trees.setMatrixAt(i, d.matrix);
    }
    scene.add(trees);

    // cliff rocks + glowing crystals on the ledge
    const rockMat = rock(0x241545, VIOLET, 0.12);
    for (let i = 0; i < 46; i++) {
        const a = (i / 46) * Math.PI * 2;
        const x = Math.cos(a) * 80 * (0.95 + rand() * 0.1);
        const z = Math.sin(a) * 50 * (0.95 + rand() * 0.1);
        if (z < -36) continue;
        const r = new THREE.Mesh(new THREE.DodecahedronGeometry(4 + rand() * 5), rockMat);
        r.position.set(x, -3 + rand() * 4, z);
        r.rotation.set(rand() * 3, rand() * 3, rand() * 3);
        scene.add(r);
    }
    const crystalCols = [VIOLET, CYAN, 0xf472b6];
    for (let i = 0; i < 44; i++) {
        const a = rand() * Math.PI * 2;
        const f = 0.84 + rand() * 0.14;
        const x = Math.cos(a) * 82 * f;
        const z = Math.sin(a) * 52 * f;
        if (z < -40 || (x / 62) ** 2 + (z / 40) ** 2 < 1) continue;
        const col = crystalCols[Math.floor(rand() * 3)];
        const cr = new THREE.Mesh(
            new THREE.ConeGeometry(0.7, 3 + rand() * 4, 5),
            new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.7, roughness: 0.2 }),
        );
        cr.position.set(x, 2.5, z);
        cr.rotation.set((rand() - 0.5) * 0.5, 0, (rand() - 0.5) * 0.5);
        scene.add(cr);
    }

    // floating shards in the sky
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + rand();
        const r = 105 + rand() * 40;
        const g = new THREE.Group();
        const m = new THREE.Mesh(new THREE.DodecahedronGeometry(3 + rand() * 3), rockMat);
        const col = crystalCols[i % 3];
        const cr = new THREE.Mesh(new THREE.ConeGeometry(0.8, 4, 5), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.8 }));
        cr.position.y = 4;
        g.add(m, cr);
        g.position.set(Math.cos(a) * r, 18 + rand() * 40, Math.sin(a) * r * 0.7 - 20);
        scene.add(g);
        bob.push({ o: g, y: g.position.y, p: rand() * 6 });
    }

    // fireflies
    const fp = new Float32Array(240 * 3);
    for (let i = 0; i < 240; i++) {
        fp[i * 3] = (rand() - 0.5) * 140;
        fp[i * 3 + 1] = 1 + rand() * 30;
        fp[i * 3 + 2] = (rand() - 0.5) * 90;
    }
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
    const flies = new THREE.Points(fg, new THREE.PointsMaterial({ color: 0xc4b5fd, size: 0.7, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    scene.add(flies);

    // waterfalls
    const wc = makeCanvas(64, 256);
    for (let i = 0; i < 24; i++) {
        wc.g.fillStyle = `rgba(190,235,255,${0.25 + rand() * 0.6})`;
        wc.g.fillRect(rand() * 60, rand() * 256, 2 + rand() * 3, 40 + rand() * 120);
    }
    const wtex = toTex(wc.cv, 1, 2);
    const wmat = new THREE.MeshBasicMaterial({ map: wtex, color: 0x66ccff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    for (const [x, z] of [[-74, 34], [74, 34], [78, -18], [-78, -16]]) {
        const w = new THREE.Mesh(new THREE.PlaneGeometry(6, 26), wmat);
        w.position.set(x, -6, z);
        scene.add(w);
    }

    return {
        tick(t: number) {
            wtex.offset.y = -t * 0.7;
            topCrown.rotation.y = t * 0.4;
            midCrown.rotation.y = -t * 0.6;
            midCrown.position.y = 4.5 + Math.sin(t * 1.6) * 0.3;
            beamMat.opacity = 0.1 + Math.sin(t * 2) * 0.04;
            spin.forEach((s) => (s.o.rotation.y = t * s.speed));
            bob.forEach((b) => (b.o.position.y = b.y + Math.sin(t * 0.7 + b.p) * 1.5));
            flies.rotation.y = t * 0.02;
            flies.position.y = Math.sin(t * 0.5) * 0.8;
        },
    };
}