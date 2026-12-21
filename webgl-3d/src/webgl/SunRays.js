/**
 * SONNENSTRAHLEN (Dez. 2026, Wunsch: „Lichtstrahlen durch Wolkenlücken“): ein Schritt der Bildaufbereitung. Er nimmt die hellen
 * HIMMELSPUNKTE des Bildes (Tiefe = leer, also kein Gelände, Baum oder Haus davor) und verwischt sie strahlenförmig zur Sonne hin –
 * wo Grate, Bäume oder dichte Wolken die Sonne teilweise verdecken, fallen helle Bahnen und dunkle Schattengassen ins Bild.
 * Gerechnet in halber Auflösung, danach aufaddiert. Die Szene schaltet ihn nur ein, wenn die Sonne im oder knapp neben dem Bild
 * steht (sonst kostet er nichts) und nur auf den Stufen mit Glühen.
 */
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const VS = /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const RAYS_FS = /* glsl */`
    uniform sampler2D tColor, tDepth;
    uniform vec2 uSun;
    uniform float uAspect, uThresh, uLen;
    varying vec2 vUv;
    const int N = 40;
    void main() {
        vec2 st = (uSun - vUv) * uLen / float(N);
        // kleiner Versatz je Bildpunkt gegen Treppenstufen in den Strahlen
        float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        vec2 uv = vUv + st * j;
        float w = 1.0;
        vec3 acc = vec3(0.0);
        for (int i = 0; i < N; i++) {
            float sky = step(0.9999999, texture2D(tDepth, uv).x);
            vec3 c = texture2D(tColor, uv).rgb;
            float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
            acc += sky * max(l - uThresh, 0.0) * w * (c / max(l, 1e-3));
            w *= 0.962;
            uv += st;
        }
        vec2 dd = (vUv - uSun) * vec2(uAspect, 1.0);
        float fall = 1.0 / (1.0 + dot(dd, dd) * 5.0);
        gl_FragColor = vec4(acc / float(N) * fall, 1.0);
    }`;

const MIX_FS = /* glsl */`
    uniform sampler2D tDiffuse, tRays;
    uniform vec3 uCol;
    uniform float uStrength;
    varying vec2 vUv;
    void main() {
        vec3 c = texture2D(tDiffuse, vUv).rgb;
        gl_FragColor = vec4(c + texture2D(tRays, vUv).rgb * uCol * uStrength, 1.0);
    }`;

export class SunRaysPass extends Pass {
    constructor() {
        super();
        /** Tiefe des Szenenbilds (setzt die Szene, sobald gezeichnet ist). */
        this.depth = null;
        this.rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false });
        this.rayMat = new THREE.ShaderMaterial({
            uniforms: {
                tColor: { value: null }, tDepth: { value: null },
                uSun: { value: new THREE.Vector2(0.5, 0.5) }, uAspect: { value: 1 }, uThresh: { value: 0.72 }, uLen: { value: 0.9 }
            },
            vertexShader: VS, fragmentShader: RAYS_FS, depthTest: false, depthWrite: false
        });
        this.mixMat = new THREE.ShaderMaterial({
            uniforms: { tDiffuse: { value: null }, tRays: { value: null }, uCol: { value: new THREE.Color(1, 0.95, 0.85) }, uStrength: { value: 0 } },
            vertexShader: VS, fragmentShader: MIX_FS, depthTest: false, depthWrite: false
        });
        this.q1 = new FullScreenQuad(this.rayMat);
        this.q2 = new FullScreenQuad(this.mixMat);
    }
    /** Sonne im Bild (0…1), Stärke und Farbe der Strahlen. */
    set(sunX, sunY, strength, color) {
        this.rayMat.uniforms.uSun.value.set(sunX, sunY);
        this.mixMat.uniforms.uStrength.value = strength;
        if (color) this.mixMat.uniforms.uCol.value.copy(color);
    }
    setSize(w, h) {
        this.rt.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1));
        this.rayMat.uniforms.uAspect.value = w / Math.max(1, h);
    }
    render(renderer, writeBuffer, readBuffer) {
        this.rayMat.uniforms.tColor.value = readBuffer.texture;
        this.rayMat.uniforms.tDepth.value = this.depth;
        renderer.setRenderTarget(this.rt);
        this.q1.render(renderer);
        this.mixMat.uniforms.tDiffuse.value = readBuffer.texture;
        this.mixMat.uniforms.tRays.value = this.rt.texture;
        renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
        this.q2.render(renderer);
    }
    dispose() {
        this.rt.dispose(); this.rayMat.dispose(); this.mixMat.dispose(); this.q1.dispose(); this.q2.dispose();
    }
}
