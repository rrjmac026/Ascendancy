import * as THREE from 'three';

export type HoloSide = { name: string; troops: number; score: number };
export type HoloInfo = {
    district: string;
    phase: string;
    endsAt: number;
    done: boolean;
    winner: string | null;
    a: HoloSide;
    d: HoloSide;
};

type Paint = (g: CanvasRenderingContext2D, w: number, h: number) => void;
type Holo = { group: THREE.Group; paint: (draw: Paint) => void };

function text(g: CanvasRenderingContext2D, t: string, x: number, y: number, px: number, color: string, align: CanvasTextAlign = 'left') {
    g.font = `bold ${px}px sans-serif`;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.fillStyle = color;
    g.shadowColor = color;
    g.shadowBlur = 12;
    g.fillText(t, x, y, 460);
    g.shadowBlur = 0;
}

function createHolo(width: number, height: number, hex: number, css: string): Holo {
    const cw = 512;
    const ch = Math.round((cw * height) / width);
    const cv = document.createElement('canvas');
    cv.width = cw;
    cv.height = ch;
    const g = cv.getContext('2d');
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;

    const geo = new THREE.PlaneGeometry(width, height);
    const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    );
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: hex }));
    const group = new THREE.Group();
    group.add(mesh, edge);

        const paint = (draw: Paint) => {
        if (!g) return;
        g.clearRect(0, 0, cw, ch);
        const bg = g.createLinearGradient(0, 0, 0, ch);
        bg.addColorStop(0, 'rgba(12,8,38,0.92)');
        bg.addColorStop(1, 'rgba(4,10,26,0.82)');
        g.fillStyle = bg;
        g.fillRect(0, 0, cw, ch);
        g.strokeStyle = 'rgba(255,255,255,0.05)';
        g.lineWidth = 1;
        g.beginPath();
        for (let y = 0; y < ch; y += 4) {
            g.moveTo(0, y);
            g.lineTo(cw, y);
        }
        g.stroke();
        g.shadowColor = css;
        g.shadowBlur = 18;
        g.strokeStyle = css;
        g.lineWidth = 5;
        g.strokeRect(6, 6, cw - 12, ch - 12);
        g.shadowBlur = 0;
        g.lineWidth = 10;
        const k = 46;
        [[6, 6, 1, 1], [cw - 6, 6, -1, 1], [6, ch - 6, 1, -1], [cw - 6, ch - 6, -1, -1]].forEach(([x, y, dx, dy]) => {
            g.beginPath();
            g.moveTo(x, y + dy * k);
            g.lineTo(x, y);
            g.lineTo(x + dx * k, y);
            g.stroke();
        });
        draw(g, cw, ch);
        tex.needsUpdate = true;
    };

    return { group, paint };
}

export function addHolos(scene: THREE.Scene) {
    const back = createHolo(24, 9, 0x22d3ee, '#22d3ee');
    const atk = createHolo(14, 11, 0xf87171, '#f87171');
    const def = createHolo(14, 11, 0x38bdf8, '#38bdf8');

    atk.group.position.set(-50, 19, 16);
    atk.group.rotation.y = 0.5;
    def.group.position.set(50, 19, 16);
    def.group.rotation.y = -0.5;
    scene.add(back.group, atk.group, def.group);
    atk.group.scale.setScalar(1.25);
    def.group.scale.setScalar(1.25);

    const floats = [
        { g: back.group, y: 16, p: 0 },
        { g: atk.group, y: 20, p: 2 },
        { g: def.group, y: 20, p: 4 },
    ];

    return {
        back,
        atk,
        def,
        tick(t: number) {
            floats.forEach((f) => (f.g.position.y = f.y + Math.sin(t * 0.9 + f.p) * 0.4));
        },
    };
}

export type Holos = ReturnType<typeof addHolos>;

const PHASE: Record<string, string> = {
    preparation: 'PREPARING',
    active: 'FIGHTING',
    ending: 'COUNTING RESULTS',
    resolved: 'FINISHED',
};

function clock(sec: number) {
    const s = Math.max(0, Math.round(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function paintHolos(h: Holos, info: HoloInfo) {
    h.back.paint((g, w) => {
        text(g, `WAR FOR ${info.district.toUpperCase()}`, w / 2, 52, 44, '#a5f3fc', 'center');
        text(g, `${info.a.name}  vs  ${info.d.name}`, w / 2, 104, 28, '#e2e8f0', 'center');
        const status = info.done
            ? info.winner
                ? `🏆 ${info.winner} wins`
                : 'STALEMATE'
            : `${PHASE[info.phase] ?? info.phase.toUpperCase()} · ${clock((info.endsAt - Date.now()) / 1000)}`;
        text(g, status, w / 2, 152, 34, info.done ? '#fcd34d' : '#fde047', 'center');
    });

    const side = (holo: Holo, label: string, color: string, emoji: string, s: HoloSide) =>
        holo.paint((g, w) => {
            g.globalAlpha = 0.16;
            g.font = '220px sans-serif';
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillText(emoji, w / 2, 210);
            g.globalAlpha = 1;
            text(g, label, w / 2, 48, 28, color, 'center');
            text(g, s.name, w / 2, 100, 38, '#ffffff', 'center');
            text(g, String(s.troops), w / 2, 220, 120, color, 'center');
            text(g, info.done ? 'troops left standing' : 'troops on the ground', w / 2, 296, 26, '#94a3b8', 'center');
            text(g, `⚔ ${s.score} fight pts`, w / 2, 352, 30, '#fcd34d', 'center');
        });

    side(h.atk, 'ATTACKER', '#f87171', '🌹', info.a);
    side(h.def, 'DEFENDER', '#38bdf8', '✊', info.d);
}