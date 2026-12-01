"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

export type BossAnimState =
  | "idle"
  | "hit"
  | "crit"
  | "attack"
  | "defeated"
  | "laugh_explode";

export interface BossCanvas3DProps {
  hpPercent: number;
  animState: BossAnimState;
  animTrigger: number;
}

// Bảng màu Claude Warm Editorial / Matte Clay
const COLORS = {
  terracotta: 0xd97757,
  cream: 0xf5f2eb,
  paperLight: 0xfffdf8,
  charcoal: 0x2d2b28,
  sage: 0x6b8e78,
  mustard: 0xe2a84b,
  warmFlash: 0xfde6c4,
  boomOrange: 0xe86a3e,
};

// Fallback SVG cùng phong cách đất sét lì khi thiết bị không hỗ trợ WebGL
function SvgBossFallback({ hpPercent, animState }: BossCanvas3DProps) {
  const scale = 0.78 + (0.22 * Math.max(0, Math.min(100, hpPercent))) / 100;
  const isHit = animState === "hit" || animState === "crit";
  const isAttack = animState === "attack";
  const isDefeated = animState === "defeated";
  const isLaughExplode = animState === "laugh_explode";

  return (
    <div className="flex h-full w-full items-center justify-center">
      <svg
        viewBox="0 0 220 180"
        className={`h-[170px] w-[210px] transition-all duration-300 ${
          isHit ? "scale-x-110 scale-y-90" : ""
        } ${isAttack || isLaughExplode ? "scale-110" : ""} ${
          isDefeated ? "rotate-180 scale-0 opacity-0 duration-700" : ""
        }`}
        style={{
          transform: isDefeated ? undefined : `scale(${scale.toFixed(2)})`,
        }}
        aria-label="Linh vật Trùm MemoQuest"
      >
        {/* Sóng nổ khi cười & phát nổ */}
        {isLaughExplode && (
          <g>
            <circle cx="110" cy="90" r="78" fill="#E2A84B" opacity="0.28" />
            <circle cx="110" cy="90" r="58" fill="#D97757" opacity="0.32" />
          </g>
        )}

        {/* Bóng đổ nền */}
        <ellipse cx="110" cy="154" rx="52" ry="10" fill="#2D2B28" opacity="0.1" />

        {/* 3 mảnh kiến thức bay xung quanh */}
        <rect
          x="26"
          y="46"
          width="24"
          height="30"
          rx="4"
          fill="#FFFDF8"
          stroke="#E5DEC9"
          strokeWidth="2"
          transform="rotate(-14 38 61)"
        />
        <rect
          x="166"
          y="40"
          width="24"
          height="24"
          rx="5"
          fill="#6B8E78"
          transform="rotate(16 178 52)"
        />
        <rect
          x="164"
          y="108"
          width="26"
          height="18"
          rx="4"
          fill="#F5F2EB"
          stroke="#D8CFC0"
          strokeWidth="2"
          transform="rotate(-10 177 117)"
        />

        {/* Thân Trùm đa diện bo mềm màu cam đất */}
        <path
          d="M110 34 L152 54 L162 102 L134 138 L86 138 L58 102 L68 54 Z"
          fill={isHit ? "#E99B7E" : isLaughExplode ? "#E25C36" : "#D97757"}
          stroke="#C56444"
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {/* Biểu cảm mắt & miệng */}
        {isLaughExplode ? (
          <>
            <path
              d="M82 88 Q92 78 102 88"
              fill="none"
              stroke="#2D2B28"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M118 88 Q128 78 138 88"
              fill="none"
              stroke="#2D2B28"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path d="M90 104 Q110 124 130 104 Z" fill="#2D2B28" />
          </>
        ) : isHit ? (
          <>
            <path
              d="M84 84 L96 90 L84 96"
              fill="none"
              stroke="#2D2B28"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M136 84 L124 90 L136 96"
              fill="none"
              stroke="#2D2B28"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        ) : (
          <>
            <ellipse cx="92" cy="90" rx="6" ry="8" fill="#2D2B28" />
            <ellipse cx="128" cy="90" rx="6" ry="8" fill="#2D2B28" />
            {isAttack && (
              <>
                <line
                  x1="82"
                  y1="74"
                  x2="100"
                  y2="80"
                  stroke="#2D2B28"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <line
                  x1="138"
                  y1="74"
                  x2="120"
                  y2="80"
                  stroke="#2D2B28"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
              </>
            )}
          </>
        )}
      </svg>
    </div>
  );
}

export default function BossCanvas3D({
  hpPercent,
  animState,
  animTrigger,
}: BossCanvas3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const stateRef = useRef({
    hpPercent,
    animState,
    animTrigger,
    reactionType: "idle" as BossAnimState,
    reactionStart: 0,
    defeatStart: 0,
    laughExplodeStart: 0,
  });

  useEffect(() => {
    const now = performance.now() / 1000;
    stateRef.current.hpPercent = hpPercent;
    stateRef.current.animState = animState;

    if (animState === "defeated") {
      if (stateRef.current.defeatStart === 0) {
        stateRef.current.defeatStart = now;
      }
      stateRef.current.laughExplodeStart = 0;
      stateRef.current.reactionType = "defeated";
    } else if (animState === "laugh_explode") {
      if (stateRef.current.laughExplodeStart === 0) {
        stateRef.current.laughExplodeStart = now;
      }
      stateRef.current.defeatStart = 0;
      stateRef.current.reactionType = "laugh_explode";
    } else {
      stateRef.current.defeatStart = 0;
      stateRef.current.laughExplodeStart = 0;
      if (animTrigger !== stateRef.current.animTrigger) {
        stateRef.current.animTrigger = animTrigger;
        stateRef.current.reactionType = animState;
        stateRef.current.reactionStart = now;
      }
    }
  }, [hpPercent, animState, animTrigger]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let rafId = 0;
    let resizeObserver: ResizeObserver | null = null;
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };

    try {
      const width = container.clientWidth || 320;
      const height = container.clientHeight || 195;

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "low-power",
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.04;

      const domEl = renderer.domElement;
      domEl.style.width = "100%";
      domEl.style.height = "100%";
      domEl.style.display = "block";
      container.innerHTML = "";
      container.appendChild(domEl);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setWebglFailed(true);
      };
      domEl.addEventListener("webglcontextlost", handleContextLost, false);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 50);
      camera.position.set(0, 0.2, 4.5);
      camera.lookAt(0, 0, 0);

      // Ánh sáng ấm kiểu studio biên tập (Warm Editorial)
      scene.add(new THREE.HemisphereLight(0xfff9f0, 0xd8cbb8, 1.38));

      const keyLight = new THREE.DirectionalLight(0xfff4e2, 1.25);
      keyLight.position.set(3.2, 4.5, 4.2);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0xf5f2eb, 0.45);
      rimLight.position.set(-3.5, 1.8, -2.2);
      scene.add(rimLight);

      const bossGroup = new THREE.Group();
      scene.add(bossGroup);

      const bodyMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: COLORS.terracotta,
          roughness: 0.85,
          metalness: 0.05,
          flatShading: true,
          emissive: new THREE.Color(0x000000),
          emissiveIntensity: 0,
        })
      );

      const bodyMesh = new THREE.Mesh(
        trackGeo(new THREE.IcosahedronGeometry(0.92, 2)),
        bodyMat
      );
      bossGroup.add(bodyMesh);

      const charcoalMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: COLORS.charcoal,
          roughness: 0.85,
          metalness: 0.05,
        })
      );

      const eyeGeo = trackGeo(new THREE.SphereGeometry(0.105, 16, 16));
      const leftEye = new THREE.Mesh(eyeGeo, charcoalMat);
      leftEye.position.set(-0.27, 0.11, 0.84);
      leftEye.scale.set(1, 1.25, 0.65);

      const rightEye = new THREE.Mesh(eyeGeo, charcoalMat);
      rightEye.position.set(0.27, 0.11, 0.84);
      rightEye.scale.set(1, 1.25, 0.65);
      bossGroup.add(leftEye, rightEye);

      const browGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.042, 0.05));
      const leftBrow = new THREE.Mesh(browGeo, charcoalMat);
      leftBrow.position.set(-0.27, 0.31, 0.82);

      const rightBrow = new THREE.Mesh(browGeo, charcoalMat);
      rightBrow.position.set(0.27, 0.31, 0.82);
      bossGroup.add(leftBrow, rightBrow);

      // Miệng cười hả hê của Boss khi người chơi thua
      const laughMouth = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.22, 16, 12)),
        charcoalMat
      );
      laughMouth.position.set(0, -0.18, 0.83);
      laughMouth.scale.set(1.2, 0.6, 0.35);
      laughMouth.visible = false;
      bossGroup.add(laughMouth);

      // Bóng mềm trên mặt đất
      const shadowMesh = new THREE.Mesh(
        trackGeo(new THREE.CircleGeometry(0.86, 32)),
        trackMat(
          new THREE.MeshBasicMaterial({
            color: COLORS.charcoal,
            transparent: true,
            opacity: 0.09,
          })
        )
      );
      shadowMesh.rotation.x = -Math.PI / 2;
      shadowMesh.position.set(0, -1.2, 0);
      scene.add(shadowMesh);

      // 3 mảnh kiến thức hình học bay lơ lửng
      const satGroup = new THREE.Group();
      scene.add(satGroup);

      const creamCardMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: COLORS.paperLight,
          roughness: 0.88,
          metalness: 0.04,
        })
      );
      const sageMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: COLORS.sage,
          roughness: 0.85,
          metalness: 0.05,
        })
      );
      const warmCreamMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: COLORS.cream,
          roughness: 0.86,
          metalness: 0.05,
        })
      );

      const sat1 = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.32, 0.42, 0.045)),
        creamCardMat
      );
      const sat2 = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.25, 0.25, 0.25)),
        sageMat
      );
      const sat3 = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.36, 0.24, 0.05)),
        warmCreamMat
      );

      const satellites = [
        { mesh: sat1, angleOffset: 0.2, radius: 1.56, yOffset: 0.26, speed: 0.72 },
        { mesh: sat2, angleOffset: 2.35, radius: 1.48, yOffset: -0.22, speed: 0.85 },
        { mesh: sat3, angleOffset: 4.45, radius: 1.62, yOffset: 0.08, speed: 0.65 },
      ];
      satellites.forEach((s) => satGroup.add(s.mesh));

      // Sóng xung kích & 18 mảnh đất sét phát nổ lớn khi Boss kết liễu
      const shockwaveMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: COLORS.mustard,
          transparent: true,
          opacity: 0,
        })
      );
      const shockwaveMesh = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.6, 20, 20)),
        shockwaveMat
      );
      shockwaveMesh.visible = false;
      scene.add(shockwaveMesh);

      const debrisGeo = trackGeo(new THREE.DodecahedronGeometry(0.18, 0));
      const debrisPalette = [
        COLORS.boomOrange,
        COLORS.mustard,
        COLORS.terracotta,
        COLORS.paperLight,
        COLORS.charcoal,
      ];
      const explosionDebris = Array.from({ length: 18 }).map((_, idx) => {
        const theta = (idx / 18) * Math.PI * 2;
        const phi = ((idx % 5) - 2) * 0.45;
        const speed = 2.6 + (idx % 4) * 0.9;
        const dir = new THREE.Vector3(
          Math.cos(theta) * Math.cos(phi) * speed,
          Math.sin(phi) * speed + 0.5,
          Math.sin(theta) * Math.cos(phi) * speed + 0.8
        );
        const mesh = new THREE.Mesh(
          debrisGeo,
          trackMat(
            new THREE.MeshStandardMaterial({
              color: debrisPalette[idx % debrisPalette.length],
              roughness: 0.82,
              metalness: 0.05,
            })
          )
        );
        mesh.visible = false;
        scene.add(mesh);
        return { mesh, dir };
      });

      resizeObserver = new ResizeObserver((entries) => {
        if (!renderer) return;
        for (const entry of entries) {
          const w = Math.max(1, Math.floor(entry.contentRect.width));
          const h = Math.max(1, Math.floor(entry.contentRect.height));
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      });
      resizeObserver.observe(container);

      const startTime = performance.now() / 1000;
      let currentScale = 1;

      const animate = () => {
        rafId = requestAnimationFrame(animate);
        if (!renderer) return;

        const now = performance.now() / 1000;
        const t = now - startTime;
        const st = stateRef.current;

        const targetHpScale =
          0.76 + (0.24 * Math.max(0, Math.min(100, st.hpPercent))) / 100;
        currentScale += (targetHpScale - currentScale) * 0.08;

        let sx = currentScale;
        let sy = currentScale;
        let sz = currentScale;
        let posX = 0;
        let posY = Math.sin(t * 2.1) * 0.1;
        let posZ = 0;
        let rotX = 0;
        let rotY = Math.sin(t * 0.75) * 0.22;
        let rotZ = 0;
        let eyeScaleY = 1.25;
        let browAngle = 0.06;
        let satBurst = 0;

        laughMouth.visible = false;
        shockwaveMesh.visible = false;
        explosionDebris.forEach((d) => (d.mesh.visible = false));

        const blinkCycle = t % 3.6;
        if (blinkCycle > 3.45) {
          eyeScaleY = 0.16;
        }

        bodyMat.emissive.setHex(0x000000);
        bodyMat.emissiveIntensity = 0;

        if (st.reactionType === "laugh_explode" && st.laughExplodeStart > 0) {
          const dt = now - st.laughExplodeStart;
          if (dt < 1.15) {
            // Giai đoạn 1: Boss cười hả hê rung bụng trêu người chơi
            const laughBounce = Math.abs(Math.sin(dt * 19));
            posY = laughBounce * 0.22;
            posZ = 0.35 + dt * 0.25;
            rotZ = Math.sin(dt * 17) * 0.16;
            rotY = Math.sin(dt * 9) * 0.2;
            sx = currentScale * (1.06 + laughBounce * 0.14);
            sy = currentScale * (1.06 - laughBounce * 0.08);
            sz = currentScale * 1.1;
            eyeScaleY = 0.26;
            browAngle = -0.25;
            laughMouth.visible = true;
            laughMouth.scale.set(1.25, 0.55 + laughBounce * 0.9, 0.4);
            bodyMat.emissive.setHex(COLORS.boomOrange);
            bodyMat.emissiveIntensity = 0.2 + dt * 0.45;
          } else {
            // Giai đoạn 2: Phát nổ lớn 3D tung tóe đẩy người chơi về sảnh
            const expT = dt - 1.15;
            const p = Math.min(1, expT / 0.95);
            const fade = Math.max(0, 1 - p);

            sx = currentScale * (1.2 + p * 0.9) * fade;
            sy = sx;
            sz = sx;
            posZ = 0.65 + p * 1.5;

            shockwaveMesh.visible = true;
            shockwaveMesh.scale.setScalar(0.5 + p * 7.2);
            shockwaveMat.opacity = Math.max(0, 0.72 * (1 - p));

            explosionDebris.forEach((d, idx) => {
              d.mesh.visible = true;
              d.mesh.position.set(
                d.dir.x * expT,
                d.dir.y * expT - expT * expT * 2.2,
                d.dir.z * expT
              );
              d.mesh.rotation.x = expT * (7 + idx);
              d.mesh.rotation.y = expT * (5 + idx * 0.5);
              d.mesh.scale.setScalar(Math.max(0.01, 1.1 - p * 0.9));
            });
          }
          satellites.forEach((s, idx) => {
            const angle = t * 2.5 + s.angleOffset;
            const rad = s.radius + (dt > 1.15 ? (dt - 1.15) * 4.5 : 0.2);
            s.mesh.position.set(
              Math.cos(angle) * rad,
              s.yOffset + (dt > 1.15 ? (dt - 1.15) * 1.4 : 0),
              Math.sin(angle) * rad * 0.5
            );
            s.mesh.rotation.x = t * 2 + idx;
          });
        } else if (st.reactionType === "defeated" && st.defeatStart > 0) {
          const dt = now - st.defeatStart;
          const progress = Math.min(1, dt / 0.95);
          const shrink = Math.max(0, 1 - progress);
          sx = shrink * currentScale;
          sy = shrink * currentScale;
          sz = shrink * currentScale;
          rotY = dt * 11;
          posY = progress * 0.25;
          shadowMesh.scale.setScalar(Math.max(0.01, shrink));

          satellites.forEach((s, idx) => {
            const angle = t * s.speed + s.angleOffset + dt * 1.4;
            const rad = s.radius + progress * 1.4;
            s.mesh.position.set(
              Math.cos(angle) * rad,
              s.yOffset + progress * (0.4 + idx * 0.15),
              Math.sin(angle) * rad * 0.55
            );
            s.mesh.rotation.x = t * 1.6 + idx;
            s.mesh.rotation.y = t * 2.1 + idx;
            s.mesh.scale.setScalar(Math.max(0.01, 1 - progress * 0.85));
          });
        } else {
          const elapsed = now - st.reactionStart;

          if (
            (st.reactionType === "hit" || st.reactionType === "crit") &&
            elapsed < 0.65
          ) {
            const p = elapsed / 0.65;
            const impact = Math.sin(p * Math.PI);
            const isCrit = st.reactionType === "crit";
            const squash = isCrit ? 0.3 : 0.22;

            sx = currentScale * (1 + impact * squash);
            sy = currentScale * (1 - impact * squash);
            sz = currentScale * (1 + impact * squash * 0.6);
            posZ = -impact * (isCrit ? 0.62 : 0.45);
            posX = Math.sin(p * Math.PI * 5) * (1 - p) * (isCrit ? 0.19 : 0.13);

            bodyMat.emissive.setHex(COLORS.warmFlash);
            bodyMat.emissiveIntensity = impact * (isCrit ? 0.52 : 0.34);

            eyeScaleY = 0.24;
            browAngle = -0.22;
            satBurst = impact * (isCrit ? 1.15 : 0.78);
          } else if (st.reactionType === "attack" && elapsed < 0.6) {
            const p = elapsed / 0.6;
            const lunge = Math.sin(p * Math.PI);

            posZ = lunge * 0.72;
            sx = currentScale * (1 - lunge * 0.08);
            sy = currentScale * (1 + lunge * 0.12);
            sz = currentScale * (1 + lunge * 0.08);
            rotX = lunge * 0.24;
            browAngle = 0.38;
          }

          shadowMesh.scale.setScalar((1 - posY * 0.35) * currentScale);

          satellites.forEach((s, idx) => {
            const angle = t * s.speed + s.angleOffset;
            const extraR = idx === 0 ? satBurst : satBurst * 0.28;
            const r = s.radius + extraR;
            s.mesh.position.set(
              Math.cos(angle) * r,
              s.yOffset + Math.sin(t * 1.9 + idx * 1.5) * 0.12,
              Math.sin(angle) * r * 0.5
            );
            s.mesh.rotation.x = t * 0.6 + idx * 0.7;
            s.mesh.rotation.y = t * 0.9 + idx * 1.1;
            s.mesh.scale.setScalar(1);
          });
        }

        bossGroup.scale.set(sx, sy, sz);
        bossGroup.position.set(posX, posY, posZ);
        bossGroup.rotation.set(rotX, rotY, rotZ);

        leftEye.scale.y = eyeScaleY;
        rightEye.scale.y = eyeScaleY;
        leftBrow.rotation.z = -browAngle;
        rightBrow.rotation.z = browAngle;

        renderer.render(scene, camera);
      };

      animate();

      return () => {
        cancelAnimationFrame(rafId);
        resizeObserver?.disconnect();
        domEl.removeEventListener("webglcontextlost", handleContextLost);
        geometries.forEach((g) => g.dispose());
        materials.forEach((m) => m.dispose());
        renderer?.dispose();
      };
    } catch {
      setWebglFailed(true);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      renderer?.dispose();
      return undefined;
    }
  }, []);

  if (webglFailed) {
    return (
      <div className="h-[190px] w-full sm:h-[210px]">
        <SvgBossFallback
          hpPercent={hpPercent}
          animState={animState}
          animTrigger={animTrigger}
        />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="h-[190px] w-full sm:h-[210px]"
      aria-label="Mô hình 3D Trùm MemoQuest"
    />
  );
}
