import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { ConflictDetail, ConflictFeedItem } from '@/types/game';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { addHolos, paintHolos, type HoloInfo, type Holos } from '@/components/battle-holo';
import { Link } from '@inertiajs/react';
import { addScenery, type Scenery } from '@/components/battle-scenery';

type Side = 'attacker' | 'defender';

type Props = {
    conflict: ConflictDetail;
    feed: ConflictFeedItem[];
    active: boolean;
    mySide: Side | null;
    punch?: number;
    backHref?: string;
};

const SIDES: Side[] = ['attacker', 'defender'];
const HEX: Record<Side, number> = { attacker: 0xf87171, defender: 0x38bdf8 };
const CSS: Record<Side, string> = { attacker: '#f87171', defender: '#38bdf8' };
const DIR: Record<Side, number> = { attacker: 1, defender: -1 };
const BASE_X = 36; // bases sit at -36 (attacker) and +36 (defender)
const L = 28; // the front line moves between -L and +L
const LANE_Z = [-9, 0, 9];
const MAX_DOTS = 40; // soldiers per side; each one stands for several troops when armies are big
const MAXP = 900;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function frontierFor(a: number, d: number) {
    if (a > 0 && d > 0) return 0.5 + (a / (a + d) - 0.5) * 0.5;
    if (a > 0) return 0.93;
    if (d > 0) return 0.07;
    return 0.5;
}

/* ---------- types ---------- */

type Unit = {
    id: number;
    side: Side;
    lane: number;
    x: number;
    z: number;
    tx: number;
    group: THREE.Group;
    rig: THREE.Group;
    sword: THREE.Group;
    born: number;
    seed: number;
    snap: boolean;
    engaged: boolean;
    killAt: number | null;
    dyingAt: number | null;
    hero?: string;
    struck?: boolean;
    fallen?: boolean;
    doneAt?: number;
    label?: THREE.Sprite;
};

type Ring = { mesh: THREE.Mesh; t: number; life: number; max: number };
type Floater = { sp: THREE.Sprite; t: number; life: number };
type Base = { group: THREE.Group; tower: THREE.Group; rubble: THREE.Group; crystal: THREE.Mesh; light: THREE.PointLight; banner: THREE.Sprite };

type Kit = {
    body: Record<Side, THREE.Material>;
    gold: THREE.Material;
    skin: THREE.Material;
    steel: THREE.Material;
    heroRing: THREE.Material;
    torso: THREE.BufferGeometry;
    head: THREE.BufferGeometry;
    blade: THREE.BufferGeometry;
    shield: THREE.BufferGeometry;
    ring: THREE.BufferGeometry;
    unitRing: THREE.BufferGeometry;
    legs: THREE.BufferGeometry;
    helm: THREE.BufferGeometry;
    plume: THREE.BufferGeometry;
    dark: THREE.Material;
};

type Pts = {
    geo: THREE.BufferGeometry;
    pos: Float32Array;
    col: Float32Array;
    base: Float32Array;
    vel: Float32Array;
    life: Float32Array;
    t: Float32Array;
    grav: Float32Array;
    next: number;
};

type World = {
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    composer: EffectComposer;
    scenery: Scenery;
    holo: Holos;
    lastPaint: number;
    kit: Kit;
    bases: Record<Side, Base>;
    pts: Pts;
    spin: { g: THREE.Group; speed: number }[];
    units: Unit[];
    rings: Ring[];
    floaters: Floater[];
    time: number;
    nextId: number;
    frontier: number;
    peak: Record<Side, number>;
    troops: Record<Side, number>;
    baseDown: Side | null;
    pending: Side | null;
    boomAt: number | null;
    initial: boolean;
};

/* ---------- small helpers ---------- */

const std = (color: number, emissive = 0x000000, ei = 0, rough = 0.7) =>
    new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: ei, roughness: rough });

const glow = (color: number, opacity = 0.85) =>
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });

function labelSprite(w: number, h: number) {
    const cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 192;
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sp.scale.set(w, h, 1);
    sp.renderOrder = 10;
    sp.userData.cv = cv;
    return sp;
}

function paintLabel(sp: THREE.Sprite, lines: { t: string; c: string; px: number }[]) {
    const cv = sp.userData.cv as HTMLCanvasElement;
    const g = cv.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, 512, 192);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    const gap = 192 / lines.length;
    lines.forEach((l, i) => {
        const y = gap * (i + 0.5);
        g.font = `bold ${l.px}px sans-serif`;
        g.lineWidth = 10;
        g.strokeStyle = '#020617';
        g.strokeText(l.t, 256, y);
        g.fillStyle = l.c;
        g.fillText(l.t, 256, y);
    });
    const mat = sp.material as THREE.SpriteMaterial;
    if (mat.map) mat.map.needsUpdate = true;
}

function killSprite(sp: THREE.Sprite) {
    const mat = sp.material as THREE.SpriteMaterial;
    mat.map?.dispose();
    mat.dispose();
    sp.removeFromParent();
}

function dashedRing(r: number, color: number, n: number, w: number) {
    const g = new THREE.Group();
    const mat = glow(color, 0.8);
    for (let i = 0; i < n; i++) {
        const geo = new THREE.RingGeometry(r, r + w, 10, 1, (i / n) * Math.PI * 2, ((Math.PI * 2) / n) * 0.6);
        const m = new THREE.Mesh(geo, mat);
        m.rotation.x = -Math.PI / 2;
        g.add(m);
    }
    g.position.y = 0.06;
    return g;
}

/* ---------- particles, rings, floating text ---------- */

function emit(W: World, x: number, y: number, z: number, color: number, n: number, o: { speed?: number; grav?: number; up?: number; life?: number } = {}) {
    const P = W.pts;
    const c = new THREE.Color(color);
    const speed = o.speed ?? 8;
    for (let k = 0; k < n; k++) {
        const i = P.next++ % MAXP;
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.35 + Math.random() * 0.8);
        P.pos[i * 3] = x;
        P.pos[i * 3 + 1] = y;
        P.pos[i * 3 + 2] = z;
        P.vel[i * 3] = Math.cos(a) * v;
        P.vel[i * 3 + 1] = (o.up ?? 0) + Math.random() * speed * 0.7;
        P.vel[i * 3 + 2] = Math.sin(a) * v;
        P.base[i * 3] = c.r;
        P.base[i * 3 + 1] = c.g;
        P.base[i * 3 + 2] = c.b;
        P.life[i] = (o.life ?? 0.6) * (0.7 + Math.random() * 0.6);
        P.t[i] = 0;
        P.grav[i] = o.grav ?? 18;
    }
}

function updateParticles(W: World, dt: number) {
    const P = W.pts;
    for (let i = 0; i < MAXP; i++) {
        if (P.life[i] <= 0) continue;
        P.t[i] += dt;
        if (P.t[i] >= P.life[i]) {
            P.life[i] = 0;
            P.pos[i * 3 + 1] = -999;
            P.col[i * 3] = P.col[i * 3 + 1] = P.col[i * 3 + 2] = 0;
            continue;
        }
        P.vel[i * 3 + 1] -= P.grav[i] * dt;
        P.pos[i * 3] += P.vel[i * 3] * dt;
        P.pos[i * 3 + 1] += P.vel[i * 3 + 1] * dt;
        P.pos[i * 3 + 2] += P.vel[i * 3 + 2] * dt;
        const f = 1 - P.t[i] / P.life[i];
        P.col[i * 3] = P.base[i * 3] * f;
        P.col[i * 3 + 1] = P.base[i * 3 + 1] * f;
        P.col[i * 3 + 2] = P.base[i * 3 + 2] * f;
    }
    (P.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (P.geo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
}

function addRing(W: World, x: number, z: number, color: number, max: number, life: number, delay = 0) {
    const mesh = new THREE.Mesh(W.kit.unitRing, glow(color, 0.9));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.1, z);
    mesh.visible = false;
    W.scene.add(mesh);
    W.rings.push({ mesh, t: -delay, life, max });
}

function addFloater(W: World, x: number, y: number, z: number, text: string, color: string) {
    const sp = labelSprite(7, 2.6);
    paintLabel(sp, [{ t: text, c: color, px: 72 }]);
    sp.position.set(x, y, z);
    W.scene.add(sp);
    W.floaters.push({ sp, t: 0, life: 1.8 });
}

/* ---------- building the scene ---------- */

function makeBase(W: World, side: Side): Base {
    const col = HEX[side];
    const group = new THREE.Group();
    group.position.set(-DIR[side] * BASE_X, 0, 0);

    const tower = new THREE.Group();
    const wallGeo = new THREE.CylinderGeometry(3.3, 3.9, 3.2, 6);
    const wall = new THREE.Mesh(wallGeo, std(0x111c2e, col, 0.18));
    wall.position.y = 1.6;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.6, 2.4, 6), std(0x0f172a, col, 0.7));
    roof.position.y = 4.4;
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.9), std(col, col, 1.4, 0.2));
    crystal.position.y = 7;
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(wallGeo), new THREE.LineBasicMaterial({ color: col }));
    edge.position.y = 1.6;
    tower.add(wall, roof, crystal, edge);

    const pad = new THREE.Mesh(new THREE.RingGeometry(4.6, 5.2, 48), glow(col, 0.9));
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.07;

    const rubble = new THREE.Group();
    const rubMat = std(0x1c1917, 0xfb923c, 0.12, 1);
    for (let i = 0; i < 9; i++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.8 + Math.random() * 1.4, 0.5 + Math.random() * 0.9, 0.8 + Math.random() * 1.4), rubMat);
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * 3;
        b.position.set(Math.cos(a) * r, 0.3, Math.sin(a) * r);
        b.rotation.set(Math.random() * 0.6, Math.random() * 3, Math.random() * 0.6);
        rubble.add(b);
    }
    rubble.visible = false;

    const light = new THREE.PointLight(col, 120, 36, 2);
    light.position.y = 6;

    const banner = labelSprite(11, 4.1);
    banner.position.y = 11;

    group.add(tower, pad, rubble, light, banner);
    W.scene.add(group);
    return { group, tower, rubble, crystal, light, banner };
}

function showBaseDown(W: World, side: Side) {
    const b = W.bases[side];
    b.tower.visible = false;
    b.rubble.visible = true;
    b.light.color.set(0xfb923c);
}

function createWorld(canvas: HTMLCanvasElement): World {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;

    const scene = new THREE.Scene();


    const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 700);
    camera.position.set(0, 70, 125);

    const controls = new OrbitControls(camera, canvas);
    controls.target.set(0, 2, 0);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.enableZoom = false;
    controls.minDistance = 16;
    controls.maxDistance = 240;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.update();
    controls.saveState();

    


    // hologram rings around the arena
    const spin: World['spin'] = [];
    const scenery = addScenery(scene);


    // stars
    const starPos = new Float32Array(600 * 3);
    for (let i = 0; i < 600; i++) {
        const a = Math.random() * Math.PI * 2;
        const e = Math.random() * 1.3 + 0.1;
        const r = 120 + Math.random() * 80;
        starPos[i * 3] = Math.cos(a) * Math.cos(e) * r;
        starPos[i * 3 + 1] = Math.sin(e) * r;
        starPos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0x9fb4ff, size: 0.9, sizeAttenuation: false, transparent: true, opacity: 0.7, fog: false })));

    // shared soldier parts
    const kit: Kit = {
        body: { attacker: std(HEX.attacker, HEX.attacker, 0.4, 0.5), defender: std(HEX.defender, HEX.defender, 0.4, 0.5) },
        gold: std(0xfde047, 0xfacc15, 1.0, 0.3),
        skin: std(0xe7d3b5, 0x000000, 0, 0.8),
        steel: std(0xe5e7eb, 0xffffff, 0.4, 0.2),
        heroRing: glow(0xfde047, 0.95),
        torso: new THREE.CylinderGeometry(0.32, 0.4, 1.1, 8),
        head: new THREE.SphereGeometry(0.26, 12, 10),
        blade: new THREE.BoxGeometry(0.09, 1.2, 0.09),
        shield: new THREE.BoxGeometry(0.1, 0.75, 0.55),
        ring: new THREE.RingGeometry(0.8, 1.05, 24),
        unitRing: new THREE.RingGeometry(0.85, 1, 40),
        legs: new THREE.CylinderGeometry(0.26, 0.3, 0.6, 8),
        helm: new THREE.SphereGeometry(0.3, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        plume: new THREE.ConeGeometry(0.1, 0.55, 5),
        dark: std(0x0b1020, 0x000000, 0, 0.6),
    };

    // particles
    const pos = new Float32Array(MAXP * 3);
    for (let i = 0; i < MAXP; i++) pos[i * 3 + 1] = -999;
    const col = new Float32Array(MAXP * 3);
    const pgeo = new THREE.BufferGeometry();
    pgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    pgeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const points = new THREE.Points(
        pgeo,
        new THREE.PointsMaterial({ size: 0.55, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    points.frustumCulled = false;
    scene.add(points);
    const pts: Pts = {
        geo: pgeo,
        pos,
        col,
        base: new Float32Array(MAXP * 3),
        vel: new Float32Array(MAXP * 3),
        life: new Float32Array(MAXP),
        t: new Float32Array(MAXP),
        grav: new Float32Array(MAXP),
        next: 0,
    };

    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(512, 512), 0.8, 0.6, 0.4));
    composer.addPass(new OutputPass());

    const W = {
        renderer,
        scene,
        camera,
        controls,
        composer,
        scenery,
        lastPaint: 0,
        kit,
        pts,
        spin,
        units: [],
        rings: [],
        floaters: [],
        time: 0,
        nextId: 1,
        frontier: 0.5,
        peak: { attacker: 0, defender: 0 },
        troops: { attacker: 0, defender: 0 },
        baseDown: null,
        pending: null,
        boomAt: null,
        initial: true,
    } as unknown as World;
    W.bases = { attacker: makeBase(W, 'attacker'), defender: makeBase(W, 'defender') };
    W.holo = addHolos(scene);
    W.holo.back.group.visible = false;
    return W;
}

function disposeWorld(W: World) {
    W.controls.dispose();
    W.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        const list = Array.isArray(mat) ? mat : mat ? [mat] : [];
        list.forEach((x) => {
            (x as THREE.SpriteMaterial).map?.dispose();
            x.dispose();
        });
    });
    Object.values(W.kit).forEach((v) => {
        if (v instanceof THREE.BufferGeometry || v instanceof THREE.Material) v.dispose();
    });
    W.composer.dispose();
    W.renderer.dispose();
}

/* ---------- units ---------- */

function spawnUnit(W: World, side: Side, lane: number, o: { born: number; snap: boolean; hero?: string; fallen?: boolean }) {
    const k = W.kit;
    const hero = !!o.hero;
    const group = new THREE.Group();
    const rig = new THREE.Group();
    group.add(rig);

    const bodyMat = hero ? k.gold : k.body[side];
    const torso = new THREE.Mesh(k.torso, bodyMat);
    torso.position.y = 0.85;
    const legs = new THREE.Mesh(k.legs, k.dark);
    legs.position.y = 0.3;
    const head = new THREE.Mesh(k.head, k.skin);
    head.position.y = 1.62;
    const helm = new THREE.Mesh(k.helm, bodyMat);
    helm.position.y = 1.7;
    const plume = new THREE.Mesh(k.plume, bodyMat);
    plume.position.set(0, 2.1, -0.05);
    const shield = new THREE.Mesh(k.shield, bodyMat);
    shield.position.set(0.28, 0.95, -0.5);
    const sword = new THREE.Group();
    sword.position.set(0.1, 1.0, 0.5);
    const blade = new THREE.Mesh(k.blade, k.steel);
    blade.position.y = 0.6;
    sword.add(blade);
    rig.add(torso, legs, head, helm, plume, shield, sword);
    group.scale.setScalar(1.5);
    group.rotation.y = side === 'attacker' ? 0 : Math.PI;

    let label: THREE.Sprite | undefined;
    if (hero) {
        group.rotation.y = side === 'attacker' ? 0 : Math.PI;
        group.scale.setScalar(1.6);
        const ring = new THREE.Mesh(k.ring, k.heroRing);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.08;
        group.add(ring);
        label = labelSprite(5, 1.9);
        paintLabel(label, [{ t: o.hero ?? '', c: '#ffffff', px: 70 }]);
        label.position.y = 2.9;
        group.add(label);
    }

    const x = -DIR[side] * (BASE_X - 4);
    const z = hero ? (Math.random() < 0.5 ? -1 : 1) * 4.5 : LANE_Z[lane];
    group.position.set(x, 0, z);
    group.visible = false;
    W.scene.add(group);

    const u: Unit = {
        id: W.nextId++,
        side,
        lane,
        x,
        z,
        tx: x,
        group,
        rig,
        sword,
        born: o.born,
        seed: Math.random() * 100,
        snap: o.snap,
        engaged: false,
        killAt: null,
        dyingAt: null,
        hero: o.hero,
        fallen: o.fallen,
        label,
    };
    W.units.push(u);
    return u;
}

/* ---------- simulation step ---------- */

function step(W: World, dt: number) {
    W.time += dt;
    const t = W.time;
    const A = W.troops.attacker;
    const D = W.troops.defender;
    const fighting = A > 0 && D > 0;
    W.frontier += (frontierFor(A, D) - W.frontier) * Math.min(1, dt * 0.9);
    const fx = (W.frontier - 0.5) * 2 * L;

    // formation: every lane is a two-wide column behind the front line
    for (const side of SIDES) {
        for (let lane = 0; lane < 3; lane++) {
            const line = W.units
                .filter((u) => u.side === side && u.lane === lane && !u.hero && u.dyingAt === null && t >= u.born)
                .sort((a, b) => a.born - b.born || a.id - b.id);
            line.forEach((u, r) => {
                const gap = 1.8 + Math.floor(r / 2) * 2.1;
                const target = clamp(side === 'attacker' ? fx - gap : fx + gap, -L - 4, L + 4);
                u.z = LANE_Z[lane] + ((r % 2) - 0.5) * 2.4;
                u.tx = target;
                if (u.snap) {
                    u.x = target;
                    u.snap = false;
                } else {
                    u.x += clamp(target - u.x, -7 * dt, 7 * dt);
                }
                u.engaged = fighting && r < 4 && Math.abs(target - u.x) < 0.6;
            });
        }
    }

    // heroes: players striking
    for (const u of W.units) {
        if (!u.hero || u.dyingAt !== null) continue;
        const tx = u.side === 'attacker' ? fx - 2.4 : fx + 2.4;
        u.tx = tx;
        u.x += clamp(tx - u.x, -26 * dt, 26 * dt);
        if (!u.struck && Math.abs(tx - u.x) < 0.4) {
            u.struck = true;
            if (u.fallen) {
                u.doneAt = t + 0.5;
                emit(W, u.x, 1.6, u.z, 0xef4444, 30, { speed: 9 });
                addRing(W, u.x, u.z, 0xef4444, 6, 0.7);
                addFloater(W, u.x, 4.5, u.z, `💀 ${u.hero}`, '#fca5a5');
            } else {
                u.doneAt = t + 1.4;
                emit(W, fx, 1.6, u.z, 0xfde047, 22, { speed: 11 });
                addRing(W, fx, u.z, HEX[u.side], 6, 0.6);
                addFloater(W, fx, 4.5, u.z, `⚔ ${u.hero}`, '#fcd34d');
            }
        }
        if (u.doneAt !== undefined && t >= u.doneAt) u.dyingAt = t;
    }

    // scheduled deaths
    for (const u of W.units) {
        if (u.killAt !== null && u.dyingAt === null && t >= u.killAt) {
            u.dyingAt = t;
            emit(W, u.x, 1.2, u.z, HEX[u.side], 12, { speed: 6 });
        }
    }
    W.units = W.units.filter((u) => {
        if (u.dyingAt !== null && t - u.dyingAt >= 0.8) {
            if (u.label) killSprite(u.label);
            u.group.removeFromParent();
            return false;
        }
        return true;
    });

    // pose every soldier
    for (const u of W.units) {
        u.group.visible = t >= u.born;
        if (!u.group.visible) continue;
        u.group.position.set(u.x, 0, u.z);
        const moving = Math.abs(u.tx - u.x) > 0.15;
        const striking = u.engaged || (!!u.hero && !!u.struck && !u.fallen);
        u.rig.position.y = moving ? Math.abs(Math.sin(t * 9 + u.seed)) * 0.12 : 0;
        u.sword.rotation.z = striking ? -0.5 - Math.abs(Math.sin(t * 9 + u.seed)) * 1.5 : -0.2;
        u.rig.rotation.z = 0;
        if (u.dyingAt !== null) {
            const f = Math.min(1, (t - u.dyingAt) / 0.8);
            u.rig.rotation.z = f * 1.5;
            u.rig.position.y = -f * 0.5;
            if (u.label) u.label.visible = false;
        }
    }

    // sparks and shockwaves where the lines meet
    if (fighting) {
        for (let lane = 0; lane < 3; lane++) {
            const both = SIDES.every((side) => W.units.some((u) => u.lane === lane && u.side === side && u.engaged));
            if (!both) continue;
            if (Math.random() < dt * 14) emit(W, fx + (Math.random() - 0.5) * 1.5, 1.3, LANE_Z[lane] + (Math.random() - 0.5) * 2, Math.random() < 0.5 ? 0xfde047 : 0xffffff, 4, { speed: 7 });
            if (Math.random() < dt * 1) addRing(W, fx, LANE_Z[lane], 0xffffff, 3, 0.5);
        }
    }

    // an army with nobody left to fight hammers the enemy base
    if (!W.baseDown && !W.pending) {
        if (A > 0 && D === 0 && Math.random() < dt * 9) emit(W, BASE_X + (Math.random() - 0.5) * 4, 2 + Math.random() * 2, (Math.random() - 0.5) * 4, 0xfde047, 3, { speed: 6 });
        if (D > 0 && A === 0 && Math.random() < dt * 9) emit(W, -BASE_X + (Math.random() - 0.5) * 4, 2 + Math.random() * 2, (Math.random() - 0.5) * 4, 0xfde047, 3, { speed: 6 });
    }

    // base explosion
    if (W.pending && W.boomAt !== null && t >= W.boomAt) {
        const side = W.pending;
        const bx = -DIR[side] * BASE_X;
        showBaseDown(W, side);
        emit(W, bx, 3, 0, 0xfb923c, 90, { speed: 16, life: 1 });
        emit(W, bx, 4, 0, 0xfde047, 50, { speed: 11, life: 0.9 });
        for (let i = 0; i < 3; i++) addRing(W, bx, 0, 0xfb923c, 9 + i * 3, 0.9, i * 0.18);
        W.baseDown = side;
        W.pending = null;
    }

    // embers over the ruins, fireworks over the winner
    if (W.baseDown) {
        const bx = -DIR[W.baseDown] * BASE_X;
        if (Math.random() < dt * 14) emit(W, bx + (Math.random() - 0.5) * 4, 0.5, (Math.random() - 0.5) * 4, 0xfb923c, 1, { speed: 0.8, up: 5, grav: -1, life: 1.6 });
        const winner: Side = W.baseDown === 'attacker' ? 'defender' : 'attacker';
        if (Math.random() < dt * 1.6) {
            const colors = [0xfde047, 0xf472b6, 0x34d399, 0x60a5fa];
            emit(W, -DIR[winner] * BASE_X + (Math.random() - 0.5) * 16, 11 + Math.random() * 6, (Math.random() - 0.5) * 16, colors[Math.floor(Math.random() * colors.length)], 40, { speed: 9, grav: 5, life: 1.2 });
        }
    }

    // bases: crystals spin, banner follows
    for (const side of SIDES) {
        const b = W.bases[side];
        b.crystal.rotation.y = t * 1.2;
        b.crystal.position.y = 7 + Math.sin(t * 2 + (side === 'attacker' ? 0 : 2)) * 0.25;
        b.light.intensity = W.baseDown === side ? 70 + 40 * Math.sin(t * 9) : 120 + 25 * Math.sin(t * 2);
    }

    // shockwaves and floating text
    for (const r of W.rings) {
        r.t += dt;
        if (r.t < 0) continue;
        const f = r.t / r.life;
        r.mesh.visible = f < 1;
        r.mesh.scale.setScalar(Math.max(0.01, r.max * f));
        (r.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.9 * (1 - f));
    }
    W.rings = W.rings.filter((r) => {
        if (r.t < r.life) return true;
        (r.mesh.material as THREE.Material).dispose();
        r.mesh.removeFromParent();
        return false;
    });
    for (const f of W.floaters) {
        f.t += dt;
        f.sp.position.y += 3.2 * dt;
        (f.sp.material as THREE.SpriteMaterial).opacity = Math.max(0, 1 - f.t / f.life);
    }
    W.floaters = W.floaters.filter((f) => {
        if (f.t < f.life) return true;
        killSprite(f.sp);
        return false;
    });

    updateParticles(W, dt);
    W.spin.forEach((s) => (s.g.rotation.y += dt * s.speed));
    W.holo.tick(t);
    W.scenery.tick(t);
}

/* ---------- component ---------- */

export default function BattleArena3D({ conflict, feed, active, mySide, backHref }: Props) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const wrap = useRef<HTMLDivElement>(null);
    const R = useRef<World | null>(null);
    const seen = useRef<number | null>(null);
    const info = useRef<HoloInfo | null>(null);
    const [scale, setScale] = useState(1);
    const [zoom, setZoom] = useState(false);

    const [left, setLeft] = useState(conflict.seconds_left);
    useEffect(() => setLeft(conflict.seconds_left), [conflict.seconds_left, conflict.phase]);
    useEffect(() => {
        if (conflict.phase === 'resolved') return;
        const id = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
        return () => clearInterval(id);
    }, [conflict.phase]);
    const hms = (s: number) => [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, '0')).join(':');

    // Once the war is over the loser is wiped out and the winner keeps its survivors.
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

    useEffect(() => {
        info.current = {
            district: conflict.district,
            phase: conflict.phase,
            endsAt: Date.now() + conflict.seconds_left * 1000,
            done: resolved,
            winner: conflict.winner_name,
            a: { name: conflict.attacker.name, troops: aT, score: conflict.attacker.score },
            d: { name: conflict.defender.name, troops: dT, score: conflict.defender.score },
        };
    }, [conflict, aT, dT, resolved]);

    // scene + render loop
    useEffect(() => {
        const el = canvas.current;
        const box = wrap.current;
        if (!el || !box) return;
        const W = createWorld(el);
        R.current = W;

        const resize = () => {
            const w = Math.max(1, box.clientWidth);
            const h = Math.max(1, box.clientHeight);
            W.renderer.setSize(w, h, false);
            W.composer.setSize(w, h);
            W.camera.aspect = w / h;
            W.camera.updateProjectionMatrix();
        };
        resize();
        const ro = new ResizeObserver(resize);
        ro.observe(box);

        let raf = 0;
        let last = performance.now();
        const frame = (now: number) => {
            const dt = Math.min(0.1, (now - last) / 1000);
            last = now;
            step(W, dt);
            if (info.current && now - W.lastPaint > 500) {
                W.lastPaint = now;
                paintHolos(W.holo, info.current);
            }
            W.controls.update();
            W.composer.render();
            raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);

        return () => {
            cancelAnimationFrame(raf);
            ro.disconnect();
            R.current = null;
            disposeWorld(W);
        };
    }, []);

    useEffect(() => {
        if (R.current) R.current.controls.enableZoom = zoom;
    }, [zoom]);

    // Server troop counts decide how many soldiers stand and how many fall.
    useEffect(() => {
        const W = R.current;
        if (!W) return;
        const first = W.initial;
        W.initial = false;
        W.troops = { attacker: aT, defender: dT };
        if (first) W.frontier = frontierFor(aT, dT);

        const per: Record<Side, number> = { attacker: 1, defender: 1 };
        SIDES.forEach((side) => {
            const troops = side === 'attacker' ? aT : dT;
            W.peak[side] = Math.max(W.peak[side], troops);
            per[side] = Math.max(1, Math.ceil(W.peak[side] / MAX_DOTS));
            const want = Math.ceil(troops / per[side]);
            const staying = W.units.filter((u) => u.side === side && !u.hero && u.dyingAt === null && u.killAt === null);

            if (want > staying.length) {
                for (let i = 0; i < want - staying.length; i++) {
                    const counts = [0, 1, 2].map((lane) => W.units.filter((u) => u.side === side && u.lane === lane).length);
                    const lane = counts.indexOf(Math.min(...counts));
                    spawnUnit(W, side, lane, { born: first ? 0 : W.time + i * 0.25, snap: first });
                }
            } else if (want < staying.length) {
                const n = staying.length - want;
                const gap = Math.min(0.5, 2.2 / n);
                staying
                    .sort((a, b) => (side === 'attacker' ? b.x - a.x : a.x - b.x))
                    .slice(0, n)
                    .forEach((u, i) => (u.killAt = W.time + 0.15 + i * gap));
            }

            paintLabel(W.bases[side].banner, [
                { t: side === 'attacker' ? conflict.attacker.name : conflict.defender.name, c: '#e2e8f0', px: 38 },
                { t: `🪖 ${troops}`, c: CSS[side], px: 68 },
            ]);
        });
        setScale(Math.max(per.attacker, per.defender));

        if (loser && W.baseDown === null && W.pending === null) {
            if (first) {
                W.baseDown = loser;
                showBaseDown(W, loser);
            } else {
                W.pending = loser;
                W.boomAt = W.time + 1.6;
            }
        }
    }, [aT, dT, loser, conflict.attacker.name, conflict.defender.name]);

    // New fights and battle rounds from the feed: heroes charge in, rounds flash, casualties float up.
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
                    const W = R.current;
                    if (!W) return;
                    const fx = (W.frontier - 0.5) * 2 * L;
                    if (e.kind === 'fight' && e.side) {
                        spawnUnit(W, e.side, 1, { born: W.time, snap: false, hero: e.character_name ?? 'Fighter' });
                    } else if (e.kind === 'down' && e.side) {
                        spawnUnit(W, e.side, 1, { born: W.time, snap: false, hero: e.character_name ?? 'Fighter', fallen: true });
                    } else if (e.kind === 'battle') {
                        for (let lane = 0; lane < 3; lane++) addRing(W, fx, LANE_Z[lane], 0xfde047, 5, 0.7);
                    }
                    if (e.attacker_lost > 0) addFloater(W, fx - 5, 4, -2, `-${e.attacker_lost} 🪖`, '#fca5a5');
                    if (e.defender_lost > 0) addFloater(W, fx + 5, 4, 2, `-${e.defender_lost} 🪖`, '#7dd3fc');
                }, i * 450),
            );
    }, [feed]);

    const outcome = resolved ? summary?.outcome : null;
    const panel = 'pointer-events-auto rounded-xl border border-cyan-400/30 bg-[#070614]/80 backdrop-blur';
    const pill = 'pointer-events-auto rounded-lg border px-3 py-2 text-sm';

    return (
        <div className="absolute inset-0 overflow-hidden bg-[#05020f] text-white">
            <style>{`@keyframes arena-banner{0%{opacity:0;transform:scale(.6)}60%{opacity:1;transform:scale(1.08)}100%{opacity:1;transform:scale(1)}}`}</style>

            <div ref={wrap} className="absolute inset-0">
                <canvas
                    ref={canvas}
                    className="block h-full w-full cursor-grab active:cursor-grabbing"
                    role="img"
                    aria-label={`${conflict.attacker.name} versus ${conflict.defender.name}`}
                />
            </div>
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_58%,rgba(5,2,15,0.7))]" />

            {/* header */}
            <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-5">
                <div>
                    <Link href={backHref ?? `/conflicts/${conflict.id}`} className="pointer-events-auto text-sm text-slate-300 hover:text-amber-400">
                        ← Back to the war room
                    </Link>
                    <h1 className="mt-2 text-3xl font-extrabold tracking-tight">⚔ Battle Arena</h1>
                    <p className="text-sm text-slate-400">Strategize. Deploy. Conquer.</p>
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                    <span className={`${pill} border-slate-700 bg-[#070614]/70 text-slate-300`}>📍 {conflict.district}</span>
                    <button
                        type="button"
                        onClick={() => setZoom((z) => !z)}
                        className={`${pill} ${zoom ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200' : 'border-slate-700 bg-[#070614]/70 text-slate-300'}`}
                    >
                        🧊 3D Arena View{zoom ? ' · zoom on' : ''}
                    </button>
                    <button
                        type="button"
                        onClick={() => R.current?.controls.reset()}
                        className={`${pill} border-slate-700 bg-[#070614]/70 text-slate-300 hover:text-cyan-300`}
                    >
                        ⟲ Reset View
                    </button>
                </div>
            </div>

            {/* result banner */}
            {outcome && (
                <div className="pointer-events-none absolute inset-0 grid place-items-center">
                    <div
                        className="rounded-2xl border-2 border-amber-400 bg-slate-950/90 px-8 py-4 text-center opacity-0 shadow-[0_0_40px_-8px_#ffa90a]"
                        style={{ animation: 'arena-banner .7s ease-out 1.8s forwards' }}
                    >
                        <p className="text-3xl font-extrabold text-amber-400">
                            {outcome === 'stalemate' ? '🤝 Stalemate' : `🏆 ${conflict.winner_name ?? 'Victory'} wins!`}
                        </p>
                        <p className="text-xs text-slate-400">{conflict.district}</p>
                    </div>
                </div>
            )}

            {/* bottom bar */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5">
                <div className={`${panel} hidden p-3 md:block`}>
                    <p className="mb-2 text-sm font-semibold">Factions</p>
                    <div className="flex gap-2">
                        {SIDES.map((side) => (
                            <div
                                key={side}
                                className={`w-24 rounded-lg border-2 p-2 text-center ${side === mySide ? 'ring-2 ring-white/40' : ''}`}
                                style={{ borderColor: CSS[side], boxShadow: `0 0 14px -4px ${CSS[side]}` }}
                            >
                                <div className="text-2xl">{side === 'attacker' ? '🌹' : '✊'}</div>
                                <p className="truncate text-xs font-semibold">{side === 'attacker' ? conflict.attacker.name : conflict.defender.name}</p>
                                <p className="font-mono text-xs" style={{ color: CSS[side] }}>
                                    {side === 'attacker' ? aT : dT} 🪖
                                </p>
                            </div>
                        ))}
                    </div>
                </div>

                <div className={`${panel} mx-auto min-w-64 border-cyan-300/50 px-6 py-3 text-center`}>
                    <p className="text-sm font-semibold">⚔ Battle Status</p>
                    {resolved ? (
                        <p className="mt-1 text-lg font-bold text-amber-400">{outcome === 'stalemate' ? 'Stalemate' : `${conflict.winner_name ?? 'Victory'} won`}</p>
                    ) : (
                        <>
                            <p className="mt-1 text-sm text-slate-300">{active ? 'Battle in progress…' : 'Preparing for battle…'}</p>
                            <p className="font-mono text-2xl font-bold text-amber-400">{hms(left)}</p>
                        </>
                    )}
                    <p className="mt-1 text-[11px] text-slate-500">{scale > 1 ? `1 soldier = ${scale} troops · ` : ''}drag to rotate</p>
                </div>

                <div className="flex items-end gap-3">
                    <div className={`${panel} hidden p-3 text-xs text-slate-300 lg:block`}>
                        <p className="mb-1 text-sm font-semibold text-white">Arena Features</p>
                        <p>🧊 Dynamic Terrain</p>
                        <p>🗼 Strategic Towers</p>
                        <p>⚡ Real-time Combat</p>
                    </div>
                    {mySide && !resolved && (
                        <Link
                            href={`/conflicts/${conflict.id}`}
                            className="pointer-events-auto rounded-xl border border-violet-300/60 bg-gradient-to-b from-violet-500 to-violet-700 px-6 py-4 text-lg font-bold shadow-[0_0_24px_-4px_#8b5cf6] hover:brightness-110"
                        >
                            ⚔ Join the fight
                        </Link>
                    )}
                </div>
            </div>
        </div>
    );
}
