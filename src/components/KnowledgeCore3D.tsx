import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { CoreState } from '../shared/types';

interface KnowledgeCore3DProps {
  state: CoreState;
  isDark: boolean;
  fileCount?: number;
  errorMessage?: string;
}

const STATE_CAPTIONS: Record<CoreState, string> = {
  idle: 'Knowledge Core Ready',
  upload: 'Document Staged',
  processing: 'Extracting Structure',
  summarizing: 'Synthesizing Knowledge',
  completed: 'Analysis Complete',
  error: 'Processing Interrupted',
};

export const KnowledgeCore3D: React.FC<KnowledgeCore3DProps> = ({
  state,
  isDark,
  fileCount = 0,
  errorMessage,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<CoreState>(state);
  const darkRef = useRef<boolean>(isDark);
  const [webglFailed, setWebglFailed] = useState(false);

  stateRef.current = state;
  darkRef.current = isDark;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const gl = renderer.getContext();
    if (!gl) {
      renderer.dispose();
      setWebglFailed(true);
      return;
    }

    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = debugInfo ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);

    const width = container.clientWidth || 240;
    const height = container.clientHeight || 240;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 50);
    camera.position.set(0, 0.2, 5.2);

    const ambient = new THREE.AmbientLight(0xffffff, 0.45);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xf5f5f5, 1.35);
    keyLight.position.set(3.2, 4.0, 4.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xa1a1aa, 0.85);
    rimLight.position.set(-4.0, -2.0, -3.0);
    scene.add(rimLight);

    const coreGroup = new THREE.Group();
    scene.add(coreGroup);

    // Central faceted crystal
    const crystalGeo = new THREE.IcosahedronGeometry(0.95, 1);
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: isDark ? 0x292c2e : 0xd4d4d8,
      metalness: 0.28,
      roughness: 0.22,
      clearcoat: isSoftwareGl ? 0.2 : 0.85,
      clearcoatRoughness: 0.18,
      flatShading: true,
    });
    const crystal = new THREE.Mesh(crystalGeo, crystalMat);
    coreGroup.add(crystal);

    // Inner glowing wireframe lattice
    const wireGeo = new THREE.IcosahedronGeometry(1.18, 1);
    const wireMat = new THREE.MeshBasicMaterial({
      color: isDark ? 0xa1a1aa : 0x52525b,
      wireframe: true,
      transparent: true,
      opacity: 0.26,
    });
    const wireShell = new THREE.Mesh(wireGeo, wireMat);
    coreGroup.add(wireShell);

    // Orbital glass-grey rings
    const ringGeo1 = new THREE.TorusGeometry(1.48, 0.014, 12, 72);
    const ringMat1 = new THREE.MeshStandardMaterial({
      color: isDark ? 0xd4d4d8 : 0x52525b,
      metalness: 0.6,
      roughness: 0.25,
      transparent: true,
      opacity: 0.55,
    });
    const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
    ring1.rotation.x = Math.PI * 0.36;
    ring1.rotation.y = Math.PI * 0.12;
    coreGroup.add(ring1);

    const ringGeo2 = new THREE.TorusGeometry(1.76, 0.01, 10, 72);
    const ringMat2 = new THREE.MeshStandardMaterial({
      color: isDark ? 0x71717a : 0x71717a,
      metalness: 0.4,
      roughness: 0.35,
      transparent: true,
      opacity: 0.38,
    });
    const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
    ring2.rotation.x = -Math.PI * 0.28;
    ring2.rotation.z = Math.PI * 0.22;
    coreGroup.add(ring2);

    // Connected floating knowledge nodes
    const nodePositions = [
      new THREE.Vector3(1.45, 0.55, 0.3),
      new THREE.Vector3(-1.38, 0.62, -0.25),
      new THREE.Vector3(1.1, -0.95, -0.4),
      new THREE.Vector3(-1.15, -0.78, 0.45),
      new THREE.Vector3(0.05, 1.48, -0.35),
      new THREE.Vector3(-0.1, -1.45, 0.25),
    ];
    const nodeGeo = new THREE.SphereGeometry(0.065, 14, 14);
    const nodeMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0xf5f5f5 : 0x27272a,
      metalness: 0.3,
      roughness: 0.2,
    });

    const nodeMeshes: THREE.Mesh[] = [];
    const lineMat = new THREE.LineBasicMaterial({
      color: isDark ? 0x71717a : 0xa1a1aa,
      transparent: true,
      opacity: 0.35,
    });
    const lineGeos: THREE.BufferGeometry[] = [];

    for (const pos of nodePositions) {
      const m = new THREE.Mesh(nodeGeo, nodeMat);
      m.position.copy(pos);
      coreGroup.add(m);
      nodeMeshes.push(m);

      const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), pos]);
      lineGeos.push(lg);
      coreGroup.add(new THREE.Line(lg, lineMat));
    }

    // Subtle dust particles
    const particleCount = isSoftwareGl ? 24 : 42;
    const pPositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const radius = 1.9 + (i % 5) * 0.22;
      const theta = (i / particleCount) * Math.PI * 2;
      const phi = ((i * 1.618) % 1) * Math.PI - Math.PI / 2;
      pPositions[i * 3] = radius * Math.cos(theta) * Math.cos(phi);
      pPositions[i * 3 + 1] = radius * Math.sin(phi);
      pPositions[i * 3 + 2] = radius * Math.sin(theta) * Math.cos(phi);
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: isDark ? 0xa1a1aa : 0x52525b,
      size: 0.032,
      transparent: true,
      opacity: 0.55,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    coreGroup.add(particles);

    const resizeObserver = new ResizeObserver((entries) => {
      if (!renderer) return;
      for (const entry of entries) {
        const w = Math.max(120, Math.round(entry.contentRect.width));
        const h = Math.max(120, Math.round(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    let rafId = 0;
    let disposed = false;
    let elapsed = 0;
    let lastTime = performance.now();

    const applyThemeColors = () => {
      const dark = darkRef.current;
      const st = stateRef.current;
      if (st === 'error') {
        crystalMat.color.setHex(0x7f1d1d);
        wireMat.color.setHex(0xef4444);
        wireMat.opacity = 0.45;
      } else {
        crystalMat.color.setHex(dark ? 0x292c2e : 0xd4d4d8);
        wireMat.color.setHex(dark ? 0xa1a1aa : 0x52525b);
        wireMat.opacity = st === 'processing' || st === 'summarizing' ? 0.46 : 0.26;
      }
      ringMat1.color.setHex(dark ? 0xd4d4d8 : 0x52525b);
      nodeMat.color.setHex(dark ? 0xf5f5f5 : 0x27272a);
      particleMat.color.setHex(dark ? 0xa1a1aa : 0x52525b);
    };

    const afterDraw = (tick: () => void) => {
      if (disposed) return;
      if (!isSoftwareGl) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      const gl2 = gl as WebGL2RenderingContext;
      if (typeof gl2.fenceSync === 'function') {
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          gl2.flush();
          const poll = () => {
            if (disposed) {
              gl2.deleteSync(sync);
              return;
            }
            const status = gl2.clientWaitSync(sync, 0, 0);
            if (status === gl2.TIMEOUT_EXPIRED) {
              setTimeout(poll, 16);
            } else {
              gl2.deleteSync(sync);
              rafId = requestAnimationFrame(tick);
            }
          };
          setTimeout(poll, 0);
          return;
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    const tick = () => {
      if (disposed || !renderer) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const st = stateRef.current;
      const speedMult =
        st === 'processing' ? 2.4 : st === 'summarizing' ? 3.0 : st === 'upload' ? 1.45 : 0.75;

      elapsed += dt * speedMult;
      applyThemeColors();

      if (!reducedMotion) {
        coreGroup.position.y = Math.sin(elapsed * 1.1) * 0.08;
        crystal.rotation.y += dt * 0.35 * speedMult;
        crystal.rotation.x += dt * 0.14 * speedMult;
        wireShell.rotation.y -= dt * 0.25 * speedMult;
        ring1.rotation.z += dt * 0.32 * speedMult;
        ring2.rotation.y -= dt * 0.26 * speedMult;
        particles.rotation.y += dt * 0.12 * speedMult;

        const targetScale =
          st === 'upload' ? 1.07 : st === 'summarizing' ? 1.05 + Math.sin(elapsed * 4) * 0.03 : 1.0;
        coreGroup.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.08);
      }

      renderer.render(scene, camera);
      if (!reducedMotion) {
        afterDraw(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      crystalGeo.dispose();
      crystalMat.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      ringGeo1.dispose();
      ringMat1.dispose();
      ringGeo2.dispose();
      ringMat2.dispose();
      nodeGeo.dispose();
      nodeMat.dispose();
      lineMat.dispose();
      lineGeos.forEach((g) => g.dispose());
      particleGeo.dispose();
      particleMat.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer?.dispose();
    };
  }, []);

  const caption =
    state === 'upload' && fileCount > 0
      ? `${fileCount} ${fileCount === 1 ? 'File' : 'Files'} Staged`
      : state === 'error' && errorMessage
        ? 'Analysis Error'
        : STATE_CAPTIONS[state];

  return (
    <div className="relative flex flex-col items-center justify-center select-none">
      {webglFailed ? (
        <div
          className="w-40 h-40 rounded-2xl border border-black/10 dark:border-white/10 bg-zinc-100 dark:bg-[#181A1B] flex items-center justify-center"
          aria-label="RKI Knowledge Core"
        >
          <svg viewBox="0 0 120 120" className="w-28 h-28 text-zinc-700 dark:text-zinc-300">
            <polygon
              points="60,14 100,38 100,82 60,106 20,82 20,38"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              opacity="0.7"
            />
            <polygon
              points="60,26 88,44 88,76 60,94 32,76 32,44"
              fill="currentColor"
              fillOpacity="0.12"
              stroke="currentColor"
              strokeWidth="1.2"
            />
            <circle cx="60" cy="60" r="6" fill="currentColor" />
            <ellipse
              cx="60"
              cy="60"
              rx="46"
              ry="16"
              transform="rotate(-24 60 60)"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              opacity="0.45"
            />
          </svg>
        </div>
      ) : (
        <div
          ref={mountRef}
          className="w-44 h-44 sm:w-48 sm:h-48"
          aria-label="Interactive 3D RKI Knowledge Core"
        />
      )}

      <div className="mt-1 text-[11px] font-mono uppercase tracking-[0.14em] text-zinc-500 dark:text-[#71717A]">
        {caption}
      </div>
    </div>
  );
};
