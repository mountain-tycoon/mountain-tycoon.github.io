// Akja (Rettungsschlitten) und der Patient darin: in der Vakuummatratze unter der Goldfolie, mit Gurten und dem eigenen Helm.
// Beides liegt längs z, Füße nach +z (in Fahrtrichtung), Kopf nach −z. Festes je Teil EIN Netz mit Eckfarben.
import * as THREE from 'three';
import { loft, kit } from './Cars3D.js';

let mat = null, foilM = null;
const cache = new Map();
const mats = () => {
    if (mat) return;
    mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 });
    foilM = new THREE.MeshStandardMaterial({ color: 0xe9b63c, roughness: 0.34, metalness: 0.35, flatShading: true, side: THREE.DoubleSide });
};
const once = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
const mesh = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; return o; };

/** Goldene Rettungsdecke: gewölbte, zerknitterte Folie, 0,62 lang. */
export function makeFoil() {
    mats();
    return mesh(once('foil', () => {
        const g = new THREE.PlaneGeometry(0.36, 0.62, 8, 10); g.rotateX(-Math.PI / 2);
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) {
            const x = p.getX(i), z = p.getZ(i), u = x / 0.18, crumple = Math.sin(x * 61 + z * 23) * 0.006 + Math.sin(z * 47 - x * 19) * 0.007;
            p.setXYZ(i, x * (1 - 0.18 * u * u), 0.135 * Math.sqrt(Math.max(0, 1 - u * u * 0.98)) * (z > 0.2 ? 1 - (z - 0.2) * 1.1 : 1) + crumple, z);
        }
        g.computeVertexNormals(); return g;
    }), foilM);
}

/** Schiene am Unterschenkel mit Verband. */
export function makeSplint() {
    mats();
    return mesh(once('splint', () => {
        const K = kit();
        for (const s of [-1, 1]) K.box('m', 0xe8541f, 0.014, 0.05, 0.3, s * 0.052, 0, 0);
        for (const z of [-0.1, 0, 0.1]) K.box('m', 0xf4f5f2, 0.122, 0.088, 0.035, 0, 0, z);
        return K.done().m;
    }), mat);
}

/** Zwei gekreuzte Ski im Schnee – so sichert man eine Unfallstelle ab. */
export function makeCrossedSkis() {
    mats();
    return mesh(once('skis', () => {
        const K = kit();
        for (const s of [-1, 1]) {
            K.box('m', 0xd3262c, 0.06, 0.92, 0.018, s * 0.02, 0.34, s * 0.012, 0, 0, s * 0.42);
            K.box('m', 0xf3f4f6, 0.062, 0.1, 0.02, s * -0.115, 0.66, s * 0.012, 0, 0, s * 0.42);
            K.box('m', 0x20262d, 0.066, 0.13, 0.05, s * 0.045, 0.3, s * 0.03, 0, 0, s * 0.42);
        }
        return K.done().m;
    }), mat);
}

/** Verpackter Patient. `userData.setLook({ helmet })` gibt ihm den Helm des Gastes. */
export function makePatient() {
    mats();
    const g = new THREE.Group();
    g.add(mesh(once('pat', () => {
        const K = kit();
        K.put('m', loft([[-0.5, 0.1, 0.0, 0.05, 0.02], [-0.42, 0.165, 0, 0.085, 0.035], [-0.2, 0.185, 0, 0.09, 0.035], [0.25, 0.165, 0, 0.085, 0.035], [0.46, 0.12, 0, 0.08, 0.03]]), 0x2f4b7c);      // Vakuummatratze
        for (const s of [-1, 1]) K.put('m', new THREE.CapsuleGeometry(0.032, 0.8, 3, 7), 0x3a5a92, s * 0.155, 0.085, -0.02, Math.PI / 2, 0, 0);
        K.put('m', new THREE.SphereGeometry(0.06, 10, 8), 0xe0ab87, 0, 0.135, -0.365);      // Gesicht nach oben
        K.box('m', 0x20262d, 0.09, 0.02, 0.034, 0, 0.185, -0.385);                          // Brille
        K.put('m', new THREE.CylinderGeometry(0.052, 0.06, 0.05, 10), 0xf4f5f2, 0, 0.12, -0.29, Math.PI / 2, 0, 0);      // Halskrause
        for (const z of [-0.14, 0.08, 0.28]) K.put('m', new THREE.TorusGeometry(0.155, 0.012, 4, 12, Math.PI).scale(1, 0.98 - (z > 0.2 ? 0.1 : 0), 1.8), 0xd3262c, 0, 0.055, z);      // Gurte
        return K.done().m;
    }), mat));
    const foil = makeFoil(); foil.position.set(0, 0.052, 0.08); foil.scale.set(0.86, 0.95, 1.08); g.add(foil);
    const hm = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45 });
    const cap = mesh(once('cap', () => new THREE.SphereGeometry(0.074, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56).rotateX(-Math.PI / 2 + 0.25)), hm); cap.position.set(0, 0.132, -0.385); g.add(cap);
    g.userData.setLook = (c) => { hm.color.set((c && c.helmet) ?? 0xf1f5f9); };
    return g;
}

/** Akja mit Holmen vorn (Deichsel) und Bügel hinten. `userData.patient` ist anfangs ausgeblendet. */
export function makeAkja() {
    mats();
    const g = new THREE.Group();
    g.add(mesh(once('akja', () => {
        const K = kit(), OR = 0xf08a12, IN = 0x8f4d09, ST = 0x9aa3ad, DK = 0x22282f;
        K.put('m', loft([[-0.62, 0.12, 0.1, 0.24, 0.05], [-0.54, 0.2, 0.045, 0.235, 0.07], [-0.2, 0.235, 0.03, 0.22, 0.07], [0.3, 0.225, 0.03, 0.22, 0.07], [0.52, 0.17, 0.07, 0.25, 0.07], [0.64, 0.08, 0.16, 0.285, 0.04]], 0.9), OR);
        K.box('m', IN, 0.36, 0.012, 1.0, 0, 0.226, -0.03);                                   // Liegefläche
        for (const s of [-1, 1]) {
            K.box('m', DK, 0.03, 0.022, 0.95, s * 0.13, 0.02, -0.03);                         // Kufen
            K.beam('m', ST, [s * 0.215, 0.26, -0.5], [s * 0.215, 0.26, 0.45], 0.022);         // Reling
            for (const z of [-0.45, 0, 0.4]) K.box('m', ST, 0.018, 0.06, 0.018, s * 0.215, 0.24, z);
            K.beam('m', ST, [s * 0.16, 0.24, 0.5], [s * 0.045, 0.3, 0.92], 0.022);            // Deichsel
            K.beam('m', ST, [s * 0.17, 0.22, -0.56], [s * 0.17, 0.66, -0.78], 0.024);         // Bügel für den Helfer
            K.box('m', DK, 0.11, 0.02, 0.2, s * 0.09, 0.07, -0.72);                           // Trittbrett
            K.put('m', new THREE.CylinderGeometry(0.06, 0.06, 0.008, 14), 0xf4f5f2, s * 0.232, 0.14, 0.05, 0, 0, Math.PI / 2);
            K.box('m', 0xd3262c, 0.01, 0.075, 0.022, s * 0.236, 0.14, 0.05); K.box('m', 0xd3262c, 0.01, 0.022, 0.075, s * 0.236, 0.14, 0.05);
        }
        K.beam('m', ST, [-0.17, 0.66, -0.78], [0.17, 0.66, -0.78], 0.026);
        return K.done().m;
    }), mat));
    const patient = makePatient(); patient.position.y = 0.225; patient.visible = false; g.add(patient);
    g.userData.patient = patient;
    return g;
}

/** Fahrtrage der Klinik: Gestell mit vier Rollen und Matratze, Liegefläche bei y = 0,36. */
export function makeGurney() {
    mats();
    return mesh(once('gurney', () => {
        const K = kit(), ST = 0xb4bcc4;
        K.box('m', 0xe9edf0, 0.34, 0.05, 1.06, 0, 0.335, 0); K.box('m', 0x2b8c86, 0.35, 0.02, 0.5, 0, 0.355, 0.24); K.box('m', 0xf7f8f9, 0.24, 0.04, 0.16, 0, 0.37, -0.4);
        for (const s of [-1, 1]) {
            K.box('m', ST, 0.02, 0.02, 1.14, s * 0.18, 0.3, 0); K.box('m', ST, 0.018, 0.018, 0.6, s * 0.2, 0.45, 0); for (const z of [-0.28, 0.28]) K.box('m', ST, 0.016, 0.15, 0.016, s * 0.2, 0.38, z);
            K.beam('m', ST, [s * 0.16, 0.3, -0.42], [s * 0.16, 0.06, 0.38], 0.02); K.beam('m', ST, [s * 0.16, 0.3, 0.42], [s * 0.16, 0.06, -0.38], 0.02);
            for (const z of [-0.4, 0.4]) K.cyl('m', 0x20262d, 0.045, 0.03, s * 0.16, 0.045, z, 0, 0, Math.PI / 2, 10);
        }
        for (const z of [-0.58, 0.58]) K.box('m', ST, 0.36, 0.02, 0.02, 0, 0.42, z);
        return K.done().m;
    }), mat);
}
