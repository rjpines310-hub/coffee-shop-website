import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { FLAVORS } from '../data/flavors';

const N = FLAVORS.length;

// Tumbler dimensions (scene units)
const H = 2.6;
const R_BOTTOM = 0.8;
const R_TOP = 1.05;
const WALL = 0.05;
const BASE = 0.22;
const FILL = 2.15;
const outerR = (y: number) => R_BOTTOM + ((R_TOP - R_BOTTOM) * y) / H;
const innerR = (y: number) => outerR(y) - WALL;

const smoothstep = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

interface Props {
  pos: number;
  mouse: { x: number; y: number };
}

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function drawLatteArt(ctx: CanvasRenderingContext2D, liquid: string, foam: string) {
  const s = ctx.canvas.width;
  const c = s / 2;
  ctx.fillStyle = foam;
  ctx.fillRect(0, 0, s, s);
  // Darker ring where the foam meets the glass
  const edge = ctx.createRadialGradient(c, c, s * 0.28, c, c, s * 0.5);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, liquid);
  ctx.fillStyle = edge;
  ctx.globalAlpha = 0.75;
  ctx.fillRect(0, 0, s, s);
  ctx.globalAlpha = 1;
  // Rosetta: stacked leaves + a pulled-through stem
  ctx.strokeStyle = liquid;
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.9;
  for (let k = 0; k < 6; k++) {
    const y = c - s * 0.26 + k * s * 0.085;
    const w = s * (0.3 - k * 0.035);
    ctx.lineWidth = s * 0.032;
    ctx.beginPath();
    ctx.moveTo(c - w, y - s * 0.02);
    ctx.quadraticCurveTo(c, y + s * 0.09, c + w, y - s * 0.02);
    ctx.stroke();
  }
  ctx.lineWidth = s * 0.024;
  ctx.beginPath();
  ctx.moveTo(c, c - s * 0.32);
  ctx.lineTo(c, c + s * 0.28);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawSleeve(ctx: CanvasRenderingContext2D, sleeve: string, liquid: string, foam: string, emblem: string) {
  const { width: w, height: h } = ctx.canvas;
  ctx.fillStyle = sleeve;
  ctx.fillRect(0, 0, w, h);
  // Corrugated paper ribs
  ctx.fillStyle = 'rgba(0,0,0,0.07)';
  for (let x = 0; x < w; x += 18) ctx.fillRect(x, 0, 7, h);
  // Borders
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(0, 10, w, 4);
  ctx.fillRect(0, h - 14, w, 4);
  // Emblem badge (u = 0.5 faces the camera at rotation 0)
  const cx = w / 2;
  const cy = h / 2;
  ctx.beginPath();
  ctx.arc(cx, cy, h * 0.36, 0, Math.PI * 2);
  ctx.fillStyle = liquid;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = foam;
  ctx.stroke();
  ctx.fillStyle = foam;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${h * 0.3}px Fraunces, Georgia, serif`;
  ctx.fillText(emblem, cx, cy + 3);
  // Wordmark on the sides
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.font = `800 ${h * 0.2}px Fraunces, Georgia, serif`;
  ctx.fillText('BREW & BITE', w * 0.22, cy);
  ctx.fillText('BREW & BITE', w * 0.78, cy);
}

export default function Cup3D({ pos, mouse }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const steamRef = useRef<HTMLDivElement>(null);
  const propsRef = useRef({ pos, mouse });
  useEffect(() => {
    propsRef.current = { pos, mouse };
  });

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return; // No WebGL: the rest of the showcase still works
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(0x000000, 0);
    host.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    const camera = new THREE.PerspectiveCamera(28, 0.75, 0.1, 100);
    camera.position.set(0, 3.6, 9.2);
    camera.lookAt(0, 1.25, 0);

    const key = new THREE.DirectionalLight(0xffffff, 1.8);
    key.position.set(3, 6, 5);
    const rim = new THREE.DirectionalLight(0xffffff, 4);
    rim.position.set(-4, 3, -5);
    scene.add(key, rim);

    const cup = new THREE.Group();
    scene.add(cup);

    // --- Liquid: lathe side wall with per-vertex colors for the foam layer
    const liquidProfile = [new THREE.Vector2(0, BASE + 0.01)];
    for (let k = 0; k <= 48; k++) {
      const y = BASE + 0.01 + ((FILL - BASE - 0.01) * k) / 48;
      liquidProfile.push(new THREE.Vector2(innerR(y) - 0.012, y));
    }
    const liquidGeo = new THREE.LatheGeometry(liquidProfile, 96);
    const liquidColors = new Float32Array(liquidGeo.attributes.position.count * 3);
    liquidGeo.setAttribute('color', new THREE.BufferAttribute(liquidColors, 3));
    const liquid = new THREE.Mesh(
      liquidGeo,
      new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.35, envMapIntensity: 0.45, clearcoat: 0.25, clearcoatRoughness: 0.2 })
    );
    cup.add(liquid);

    // --- Surface with latte art
    const [artCanvas, artCtx] = makeCanvas(512, 512);
    const artTex = new THREE.CanvasTexture(artCanvas);
    artTex.colorSpace = THREE.SRGBColorSpace;
    artTex.anisotropy = 8;
    const surface = new THREE.Mesh(
      new THREE.CircleGeometry(innerR(FILL) - 0.012, 96),
      new THREE.MeshPhysicalMaterial({ map: artTex, roughness: 0.45, clearcoat: 0.25 })
    );
    surface.position.y = FILL;
    cup.add(surface);

    // --- Ice cubes
    const iceMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.12,
      transparent: true,
      opacity: 0.5,
      clearcoat: 1,
      depthWrite: false,
    });
    const iceGeo = new RoundedBoxGeometry(0.42, 0.42, 0.42, 4, 0.08);
    const ice = [
      [0.32, FILL - 0.08, 0.22, 0.4, 0.7],
      [-0.36, FILL - 0.04, -0.06, 0.9, 0.2],
      [0.02, FILL - 0.14, -0.42, 0.2, 1.1],
    ].map(([x, y, z, rx, ry]) => {
      const m = new THREE.Mesh(iceGeo, iceMat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, 0.3);
      m.renderOrder = 1;
      cup.add(m);
      return m;
    });

    // --- Straw (iced drinks)
    const strawMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.35, clearcoat: 0.6 });
    const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 3.1, 24), strawMat);
    const strawPivot = new THREE.Group();
    strawPivot.position.set(-0.3, BASE + 0.05, 0.1);
    strawPivot.rotation.z = -0.22;
    straw.position.y = 1.55;
    strawPivot.add(straw);
    cup.add(strawPivot);

    // --- Glass: closed lathe profile with real wall thickness
    const glassProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(R_BOTTOM - 0.05, 0),
      new THREE.Vector2(R_BOTTOM, 0.05),
      new THREE.Vector2(outerR(H - 0.03), H - 0.03),
      new THREE.Vector2(outerR(H) - WALL / 2, H),
      new THREE.Vector2(innerR(H - 0.03), H - 0.03),
      new THREE.Vector2(innerR(BASE + 0.04), BASE + 0.04),
      new THREE.Vector2(innerR(BASE) - 0.05, BASE),
      new THREE.Vector2(0, BASE),
    ];
    const glassGeo = new THREE.LatheGeometry(glassProfile, 128);
    // Clear body: barely-there tint that still catches specular highlights
    const glass = new THREE.Mesh(
      glassGeo,
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.04,
        transparent: true,
        opacity: 0.07,
        clearcoat: 1,
        clearcoatRoughness: 0.02,
        envMapIntensity: 0.9,
        depthWrite: false,
      })
    );
    glass.renderOrder = 2;
    // Fresnel edges: real glass is clear head-on and bright at grazing angles
    const fresnel = new THREE.Mesh(
      glassGeo,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        vertexShader: `
          varying vec3 vN; varying vec3 vV;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vN = normalize(normalMatrix * normal);
            vV = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `
          varying vec3 vN; varying vec3 vV;
          void main() {
            float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.0);
            gl_FragColor = vec4(vec3(1.0, 0.98, 0.95) * f * 0.75, f * 0.75);
          }`,
      })
    );
    fresnel.renderOrder = 3;
    cup.add(glass, fresnel);

    // --- Paper sleeve (rotates with the cup, so the badge genuinely spins around)
    const [sleeveCanvas, sleeveCtx] = makeCanvas(1536, 200);
    const sleeveTex = new THREE.CanvasTexture(sleeveCanvas);
    sleeveTex.colorSpace = THREE.SRGBColorSpace;
    sleeveTex.anisotropy = 8;
    const S_LO = 1.0;
    const S_HI = 1.75;
    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(outerR(S_HI) + 0.012, outerR(S_LO) + 0.012, S_HI - S_LO, 128, 1, true),
      new THREE.MeshStandardMaterial({ map: sleeveTex, roughness: 0.85 })
    );
    sleeve.position.y = (S_LO + S_HI) / 2;
    sleeve.rotation.y = Math.PI;
    cup.add(sleeve);

    // --- Soft contact shadow
    const [shCanvas, shCtx] = makeCanvas(256, 256);
    const g = shCtx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(0,0,0,0.6)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    shCtx.fillStyle = g;
    shCtx.fillRect(0, 0, 256, 256);
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 3.2),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shCanvas), transparent: true, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.002;
    scene.add(shadow);

    // --- Sizing
    const resize = () => {
      const { clientWidth: w, clientHeight: h } = host;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    // --- Per-frame updates
    const cA = new THREE.Color();
    const cB = new THREE.Color();
    const liquidC = new THREE.Color();
    const foamC = new THREE.Color();
    const sleeveC = new THREE.Color();
    const tmp = new THREE.Color();
    let lastKey = '';

    const updateLook = (i: number, m: number, emblem: string) => {
      const a = FLAVORS[i];
      const b = FLAVORS[i + 1];
      liquidC.lerpColors(cA.set(a.liquid), cB.set(b.liquid), m);
      foamC.lerpColors(cA.set(a.foam), cB.set(b.foam), m);
      sleeveC.lerpColors(cA.set(a.sleeve), cB.set(b.sleeve), m);
      rim.color.lerpColors(cA.set(a.accent), cB.set(b.accent), m);
      const foamDepth = a.foamDepth + (b.foamDepth - a.foamDepth) * m;

      const lk = `${liquidC.getHexString()}${foamC.getHexString()}${sleeveC.getHexString()}${emblem}${foamDepth.toFixed(3)}`;
      if (lk === lastKey) return;
      lastKey = lk;

      const band = foamDepth * (FILL - BASE) * 0.5;
      const p = liquidGeo.attributes.position;
      for (let v = 0; v < p.count; v++) {
        const y = p.getY(v);
        const t = smoothstep(FILL - band - 0.12, FILL - band + 0.04, y);
        tmp.lerpColors(liquidC, foamC, t).multiplyScalar(0.7 + 0.3 * (y / FILL));
        liquidColors[v * 3] = tmp.r;
        liquidColors[v * 3 + 1] = tmp.g;
        liquidColors[v * 3 + 2] = tmp.b;
      }
      liquidGeo.attributes.color.needsUpdate = true;

      const lh = `#${liquidC.getHexString()}`;
      const fh = `#${foamC.getHexString()}`;
      drawLatteArt(artCtx, lh, fh);
      artTex.needsUpdate = true;
      drawSleeve(sleeveCtx, `#${sleeveC.getHexString()}`, lh, fh, emblem);
      sleeveTex.needsUpdate = true;
    };

    // Redraw text once the display font has arrived
    document.fonts?.ready.then(() => {
      lastKey = '';
    });

    const clock = new THREE.Clock();
    let raf = 0;
    let visible = true;
    const frame = () => {
      raf = visible ? requestAnimationFrame(frame) : 0;
      const t = clock.getElapsedTime();
      const { pos: p, mouse: ms } = propsRef.current;
      const i = Math.min(Math.floor(p), N - 2);
      const m = p - i;
      const twist = Math.sin(m * Math.PI);
      const a = FLAVORS[i];
      const b = FLAVORS[i + 1];

      // One full spin per flavor change: the badge is facing away exactly when it swaps
      updateLook(i, m, FLAVORS[Math.round(p)].emblem);

      const idle = 1 - twist;
      cup.rotation.y = p * Math.PI * 2 + Math.sin(t * 0.7) * 0.18 * idle + ms.x * 0.5;
      cup.rotation.z = twist * -0.22 * (i % 2 ? -1 : 1) - ms.x * 0.08;
      cup.rotation.x = ms.y * 0.18;
      cup.position.y = twist * 0.45 + Math.sin(t * 1.3) * 0.03;
      cup.scale.setScalar(1 + twist * 0.06);
      surface.rotation.set(-Math.PI / 2, 0, p * Math.PI * 1.2);

      const iced = a.iced + (b.iced - a.iced) * m;
      ice.forEach((c, k) => {
        c.scale.setScalar(Math.max(0.001, iced));
        c.position.y = FILL - 0.1 + Math.sin(t * 1.5 + k * 2) * 0.025;
      });
      strawPivot.scale.set(1, Math.max(0.001, iced), 1);
      strawMat.color.copy(rim.color);

      shadow.scale.setScalar(1 - twist * 0.25);
      (shadow.material as THREE.MeshBasicMaterial).opacity = 1 - twist * 0.5;

      if (steamRef.current) steamRef.current.style.opacity = String((a.hot + (b.hot - a.hot) * m) * 0.8 * idle);

      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(frame);

    // Pause rendering when the showcase is off-screen
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(frame);
    });
    io.observe(host);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          const mat = o.material as THREE.Material & { map?: THREE.Texture | null };
          mat.map?.dispose();
          mat.dispose();
        }
      });
      scene.environment?.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div className="relative w-full h-full">
      {/* Steam */}
      <div ref={steamRef} className="absolute left-1/2 -translate-x-1/2 top-0 w-1/2 h-1/4 pointer-events-none z-10">
        {[0, 1, 2].map((k) => (
          <svg key={k} viewBox="0 0 40 120" className="steam absolute bottom-0 h-full" style={{ left: `${10 + k * 30}%`, animationDelay: `${k * 0.9}s` }}>
            <path d="M20 118 C 4 95, 36 80, 20 58 C 4 36, 36 22, 20 2" stroke="rgba(255,255,255,.5)" strokeWidth="5" strokeLinecap="round" fill="none" />
          </svg>
        ))}
      </div>
      <div ref={hostRef} className="absolute inset-0" />
    </div>
  );
}
