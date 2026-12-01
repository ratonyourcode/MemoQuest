"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

export type ClozeAnimEvent = "idle" | "hint" | "correct" | "wrong" | "explode";

export interface ClozeBridge3DProps {
  event: ClozeAnimEvent;
  eventTrigger: number;
  streak: number;
  wrongCount: number;
  showHint: boolean;
}

const COLORS = {
  terracotta: 0xd97757,
  terracottaDark: 0xc25b3d,
  angryRed: 0xd93829,
  cream: 0xf5f2eb,
  creamLight: 0xfffdf8,
  stone: 0xe3dac9,
  charcoal: 0x2d2b28,
  sage: 0x6b8e78,
  mustard: 0xe2a84b,
  sweat: 0x9bd0e8,
};

function getAngerHex(wrongCount: number): string {
  if (wrongCount <= 0) return "#FFFDF8";
  if (wrongCount === 1) return "#FAD4C8";
  if (wrongCount === 2) return "#EE8F79";
  return "#D93829";
}

function SvgBridgeFallback({ event, showHint, wrongCount }: ClozeBridge3DProps) {
  const bodyColor = getAngerHex(wrongCount);
  const isAngry = event === "wrong" || wrongCount >= 1;
  const isExplode = event === "explode";

  return (
    <div className="flex h-full w-full items-center justify-center">
      <svg
        viewBox="0 0 280 140"
        className="h-[140px] w-[270px]"
        aria-label="Cầu Chỗ Trống 3D"
      >
        {!isExplode ? (
          <>
            <rect x="14" y="92" width="84" height="24" rx="6" fill="#E3DAC9" />
            <rect x="24" y="114" width="16" height="24" rx="3" fill="#D4C7B2" />
            <rect x="74" y="114" width="16" height="24" rx="3" fill="#D4C7B2" />
            <rect x="182" y="92" width="84" height="24" rx="6" fill="#E3DAC9" />
            <rect x="192" y="114" width="16" height="24" rx="3" fill="#D4C7B2" />
            <rect x="242" y="114" width="16" height="24" rx="3" fill="#D4C7B2" />
          </>
        ) : (
          <g>
            <circle cx="140" cy="86" r="64" fill="#E2A84B" opacity="0.35" />
            <circle cx="140" cy="86" r="42" fill="#D93829" opacity="0.4" />
            <rect x="24" y="54" width="38" height="16" rx="4" fill="#E3DAC9" transform="rotate(-32 42 62)" />
            <rect x="210" y="48" width="38" height="16" rx="4" fill="#E3DAC9" transform="rotate(28 228 56)" />
          </g>
        )}

        {event === "correct" && (
          <rect x="104" y="92" width="72" height="24" rx="6" fill="#6B8E78" />
        )}

        <g
          transform={
            isExplode
              ? "translate(140, 72) scale(1.65)"
              : event === "correct"
                ? "translate(140, 62)"
                : event === "wrong"
                  ? "translate(76, 62)"
                  : "translate(74, 64)"
          }
        >
          {showHint && !isExplode && (
            <g transform="translate(0, -40)">
              <circle cx="0" cy="0" r="9" fill="#E2A84B" />
              <rect x="-4" y="8" width="8" height="4" rx="1" fill="#2D2B28" />
            </g>
          )}
          {/* Hai tay giơ lên cằn nhằn khi sai */}
          {event === "wrong" && (
            <>
              <line x1="-15" y1="2" x2="-26" y2="-16" stroke={bodyColor} strokeWidth="6" strokeLinecap="round" />
              <line x1="15" y1="2" x2="26" y2="-16" stroke={bodyColor} strokeWidth="6" strokeLinecap="round" />
            </>
          )}
          <rect
            x="-15"
            y="-20"
            width="30"
            height="42"
            rx="15"
            fill={bodyColor}
            stroke="#C7B6A2"
            strokeWidth="2"
          />
          <rect x="-16" y="-12" width="32" height="7" rx="3.5" fill="#D97757" />
          <circle cx="-5" cy="1" r="6" fill="#FFFFFF" stroke="#2D2B28" strokeWidth="1.2" />
          <circle cx="-3.5" cy="2" r="2.5" fill="#2D2B28" />
          <circle cx="8" cy="1" r="4.5" fill="#FFFFFF" stroke="#2D2B28" strokeWidth="1.2" />
          <circle cx="9.2" cy="2" r="2" fill="#2D2B28" />
          {/* Lông mày cau có cằn nhằn */}
          {isAngry && (
            <>
              <line x1="-12" y1="-8" x2="-1" y2="-4" stroke="#2D2B28" strokeWidth="2.8" strokeLinecap="round" />
              <line x1="14" y1="-8" x2="3" y2="-4" stroke="#2D2B28" strokeWidth="2.8" strokeLinecap="round" />
            </>
          )}
        </g>
      </svg>
    </div>
  );
}

export default function ClozeBridge3D({
  event,
  eventTrigger,
  streak,
  wrongCount,
  showHint,
}: ClozeBridge3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const stateRef = useRef({
    event,
    eventTrigger,
    streak,
    wrongCount,
    showHint,
    animType: "idle" as ClozeAnimEvent,
    animStart: 0,
  });

  useEffect(() => {
    const now = performance.now() / 1000;
    stateRef.current.showHint = showHint;
    stateRef.current.streak = streak;
    stateRef.current.wrongCount = wrongCount;
    stateRef.current.event = event;

    if (eventTrigger !== stateRef.current.eventTrigger) {
      stateRef.current.eventTrigger = eventTrigger;
      stateRef.current.animType = event;
      stateRef.current.animStart = now;
    } else if (event === "idle") {
      stateRef.current.animType = "idle";
    }
  }, [event, eventTrigger, streak, wrongCount, showHint]);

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
      const height = container.clientHeight || 156;

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "low-power",
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;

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
      const camera = new THREE.PerspectiveCamera(35, width / height, 0.1, 40);
      camera.position.set(0.15, 1.45, 5.5);
      camera.lookAt(0.15, 0.15, 0);

      // Ánh sáng studio ấm
      scene.add(new THREE.HemisphereLight(0xfff9f0, 0xd8cbb8, 1.38));
      const keyLight = new THREE.DirectionalLight(0xfff4e2, 1.22);
      keyLight.position.set(3.5, 5, 4);
      scene.add(keyLight);
      const rimLight = new THREE.DirectionalLight(0xf5f2eb, 0.42);
      rimLight.position.set(-3, 2, -2);
      scene.add(rimLight);

      const stoneMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: COLORS.stone,
          roughness: 0.86,
          metalness: 0.04,
        })
      );
      const pillarMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xd3c6b2,
          roughness: 0.88,
          metalness: 0.04,
        })
      );
      const terracottaMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: COLORS.terracotta,
          roughness: 0.85,
          metalness: 0.05,
        })
      );
      const redBrickMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: COLORS.terracottaDark,
          roughness: 0.85,
          metalness: 0.05,
        })
      );
      const sageMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: COLORS.sage,
          roughness: 0.85,
          metalness: 0.05,
        })
      );

      // Chất liệu da Bé Học Sinh sẽ đỏ dần lên khi sai nhiều (tức giận)
      const calmColor = new THREE.Color(COLORS.creamLight);
      const angryColor = new THREE.Color(COLORS.angryRed);
      const creamBodyMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: calmColor.clone(),
          roughness: 0.85,
          metalness: 0.04,
          emissive: new THREE.Color(0x000000),
          emissiveIntensity: 0,
        })
      );
      const charcoalMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: COLORS.charcoal,
          roughness: 0.85,
          metalness: 0.05,
        })
      );
      const whiteEyeMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.75,
          metalness: 0.02,
        })
      );
      const bulbMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: COLORS.mustard,
          emissive: new THREE.Color(COLORS.mustard),
          emissiveIntensity: 0.45,
          roughness: 0.65,
          metalness: 0.05,
        })
      );
      const sweatMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: COLORS.sweat,
          roughness: 0.4,
          metalness: 0.05,
        })
      );
      const steamMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.9,
          metalness: 0,
          transparent: true,
          opacity: 0.75,
        })
      );

      // Các mảnh cầu có lưu vị trí gốc để phát nổ tung tóe khi thua (< 50%)
      const bridgeY = -0.52;
      const deckGeo = trackGeo(new THREE.BoxGeometry(1.16, 0.36, 0.96));
      const pillarGeo = trackGeo(new THREE.BoxGeometry(0.42, 1.0, 0.54));

      interface BridgePiece {
        mesh: THREE.Mesh;
        basePos: THREE.Vector3;
        vel: THREE.Vector3;
        spin: THREE.Vector3;
      }

      const bridgePieces: BridgePiece[] = [];
      const bridgeXs = [-2.25, -1.02, 1.52, 2.75];
      bridgeXs.forEach((bx, idx) => {
        const deck = new THREE.Mesh(deckGeo, stoneMat);
        deck.position.set(bx, bridgeY, 0);
        scene.add(deck);
        bridgePieces.push({
          mesh: deck,
          basePos: deck.position.clone(),
          vel: new THREE.Vector3((bx - 0.1) * 1.9, 2.4 + (idx % 2) * 0.9, (idx % 2 === 0 ? 1 : -1) * 1.1),
          spin: new THREE.Vector3(3 + idx, 2.5, (idx % 2 === 0 ? -4 : 4)),
        });

        const pillar = new THREE.Mesh(pillarGeo, pillarMat);
        pillar.position.set(bx, bridgeY - 0.66, 0);
        scene.add(pillar);
        bridgePieces.push({
          mesh: pillar,
          basePos: pillar.position.clone(),
          vel: new THREE.Vector3((bx - 0.1) * 1.4, 1.4, (idx % 2 === 0 ? -0.9 : 0.9)),
          spin: new THREE.Vector3(-2.5, 3, idx + 2),
        });
      });

      const dashGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.05, 0.14));
      const dashes = [-0.1, 0.25, 0.6].map((dx) => {
        const dash = new THREE.Mesh(dashGeo, terracottaMat);
        dash.position.set(dx, bridgeY + 0.14, 0.42);
        scene.add(dash);
        return dash;
      });

      const gapBrick = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.18, 0.36, 0.96)),
        sageMat
      );
      gapBrick.visible = false;
      scene.add(gapBrick);

      const shardGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.3, 0.48));
      const redShards = [
        new THREE.Mesh(shardGeo, redBrickMat),
        new THREE.Mesh(shardGeo, redBrickMat),
        new THREE.Mesh(shardGeo, redBrickMat),
      ];
      redShards.forEach((s) => {
        s.visible = false;
        scene.add(s);
      });

      // Sóng nổ cầu + 14 mảnh lửa đất sét
      const boomMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: COLORS.mustard,
          transparent: true,
          opacity: 0,
        })
      );
      const boomSphere = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.55, 18, 18)),
        boomMat
      );
      boomSphere.position.set(0.1, bridgeY + 0.1, 0);
      boomSphere.visible = false;
      scene.add(boomSphere);

      const fireDebrisGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.18, 0.18));
      const firePalette = [COLORS.angryRed, COLORS.mustard, COLORS.terracotta, COLORS.stone];
      const fireDebris = Array.from({ length: 14 }).map((_, i) => {
        const angle = (i / 14) * Math.PI * 2;
        const mesh = new THREE.Mesh(
          fireDebrisGeo,
          trackMat(
            new THREE.MeshStandardMaterial({
              color: firePalette[i % firePalette.length],
              roughness: 0.8,
              metalness: 0.05,
            })
          )
        );
        mesh.visible = false;
        scene.add(mesh);
        return {
          mesh,
          dir: new THREE.Vector3(
            Math.cos(angle) * (2.2 + (i % 3)),
            2.2 + (i % 4) * 0.7,
            Math.sin(angle) * 2.2
          ),
        };
      });

      // Nhân vật chính: Bé Học Sinh Đất Sét
      const student = new THREE.Group();
      scene.add(student);

      const bodyMesh = new THREE.Mesh(
        trackGeo(new THREE.CapsuleGeometry(0.28, 0.34, 8, 16)),
        creamBodyMat
      );
      bodyMesh.position.y = 0.44;
      student.add(bodyMesh);

      const headband = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.285, 0.048, 8, 24)),
        terracottaMat
      );
      headband.rotation.x = Math.PI / 2;
      headband.position.y = 0.62;
      student.add(headband);

      const knot = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.14, 0.08, 0.12)),
        terracottaMat
      );
      knot.position.set(-0.29, 0.62, -0.05);
      knot.rotation.z = 0.35;
      student.add(knot);

      // Mắt lồi + lông mày cau có + miệng cằn nhằn (hướng +X nhìn về khoảng trống)
      const faceGroup = new THREE.Group();
      faceGroup.position.set(0.22, 0.48, 0);
      student.add(faceGroup);

      const bigEyeWhite = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.115, 14, 14)),
        whiteEyeMat
      );
      bigEyeWhite.position.set(0.03, 0.02, 0.12);
      const bigPupil = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.052, 12, 12)),
        charcoalMat
      );
      bigPupil.position.set(0.11, -0.02, 0.16);

      const smallEyeWhite = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.082, 14, 14)),
        whiteEyeMat
      );
      smallEyeWhite.position.set(0.05, 0.01, -0.11);
      const smallPupil = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.04, 12, 12)),
        charcoalMat
      );
      smallPupil.position.set(0.11, -0.02, -0.13);

      // Lông mày cau có khi cằn nhằn
      const browGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.045, 0.18));
      const leftBrow = new THREE.Mesh(browGeo, charcoalMat);
      leftBrow.position.set(0.09, 0.14, 0.12);
      const rightBrow = new THREE.Mesh(browGeo, charcoalMat);
      rightBrow.position.set(0.09, 0.14, -0.11);

      // Miệng cằn nhằn (mở đóng liên hồi khi sai)
      const nagMouth = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.075, 12, 10)),
        charcoalMat
      );
      nagMouth.position.set(0.09, -0.14, 0);
      nagMouth.scale.set(0.5, 0.8, 1.1);
      nagMouth.visible = false;

      faceGroup.add(
        bigEyeWhite,
        bigPupil,
        smallEyeWhite,
        smallPupil,
        leftBrow,
        rightBrow,
        nagMouth
      );

      // Hai tay có khớp vai đặt ở vai để giơ cao lên trời khi cằn nhằn
      const armGeo = trackGeo(new THREE.CapsuleGeometry(0.055, 0.18, 6, 10));
      const leftShoulder = new THREE.Group();
      leftShoulder.position.set(0.02, 0.42, 0.3);
      const leftArm = new THREE.Mesh(armGeo, creamBodyMat);
      leftArm.position.y = -0.11;
      leftShoulder.add(leftArm);

      const rightShoulder = new THREE.Group();
      rightShoulder.position.set(0.02, 0.42, -0.3);
      const rightArm = new THREE.Mesh(armGeo, creamBodyMat);
      rightArm.position.y = -0.11;
      rightShoulder.add(rightArm);
      student.add(leftShoulder, rightShoulder);

      // Khói tức bốc trên đầu khi sai >= 2 câu
      const steamGeo = trackGeo(new THREE.SphereGeometry(0.085, 10, 10));
      const steamPuffs = [
        new THREE.Mesh(steamGeo, steamMat),
        new THREE.Mesh(steamGeo, steamMat),
      ];
      steamPuffs.forEach((p) => {
        p.visible = false;
        student.add(p);
      });

      const sweatDrop = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(0.065, 0.18, 12)),
        sweatMat
      );
      sweatDrop.position.set(-0.08, 0.72, 0.28);
      sweatDrop.visible = false;
      student.add(sweatDrop);

      const bulbGroup = new THREE.Group();
      bulbGroup.position.set(0, 1.15, 0);
      bulbGroup.scale.setScalar(0.001);
      const bulbGlass = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.16, 16, 16)),
        bulbMat
      );
      const bulbBase = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.07, 0.06, 0.1, 12)),
        charcoalMat
      );
      bulbBase.position.y = -0.16;
      bulbGroup.add(bulbGlass, bulbBase);
      student.add(bulbGroup);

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
      const standingY = bridgeY + 0.18;
      const edgeX = -0.78;
      const gapX = 0.25;
      let bulbScale = 0;
      let currentAnger = 0;

      const animate = () => {
        rafId = requestAnimationFrame(animate);
        if (!renderer) return;

        const now = performance.now() / 1000;
        const t = now - startTime;
        const st = stateRef.current;
        const elapsed = now - st.animStart;

        // Cậu bé đỏ dần lên theo số câu sai (0 -> kem, 3+ -> đỏ rực tức tối)
        const targetAnger =
          st.animType === "explode"
            ? 1
            : Math.min(1, st.wrongCount / 3);
        currentAnger += (targetAnger - currentAnger) * 0.08;
        creamBodyMat.color.copy(calmColor).lerp(angryColor, currentAnger);
        creamBodyMat.emissive.setHex(COLORS.angryRed);
        creamBodyMat.emissiveIntensity = currentAnger * 0.22;

        // Hơi nóng bốc trên đầu khi đã quá tức (>= 2 câu sai)
        steamPuffs.forEach((puff, idx) => {
          const showSteam = currentAnger > 0.55 && st.animType !== "explode";
          puff.visible = showSteam;
          if (showSteam) {
            const phase = (t * 1.4 + idx * 0.5) % 1;
            puff.position.set(
              (idx === 0 ? -0.12 : 0.12),
              0.88 + phase * 0.55,
              (idx === 0 ? 0.12 : -0.12)
            );
            puff.scale.setScalar(0.5 + phase * 0.8);
          }
        });

        // Bóng đèn gợi ý
        const targetBulb = st.showHint && st.animType !== "explode" ? 1 : 0;
        bulbScale += (targetBulb - bulbScale) * 0.14;
        bulbGroup.visible = bulbScale > 0.02;
        bulbGroup.scale.setScalar(Math.max(0.001, bulbScale));
        bulbGroup.rotation.z = Math.sin(t * 5.2) * 0.16;
        bulbGroup.position.y = 1.16 + Math.sin(t * 4) * 0.04;

        // Mặc định vị trí cầu bình thường
        if (st.animType !== "explode") {
          bridgePieces.forEach((bp) => {
            bp.mesh.position.copy(bp.basePos);
            bp.mesh.rotation.set(0, 0, 0);
          });
          dashes.forEach((d) => (d.visible = true));
          boomSphere.visible = false;
          fireDebris.forEach((f) => (f.mesh.visible = false));
        }

        let stuX = edgeX;
        let stuY = standingY + Math.abs(Math.sin(t * 3.1)) * 0.08;
        let stuZ = 0;
        let stuRotX = 0;
        let stuRotY = 0;
        let stuRotZ = 0;
        let stuScaleX = 1;
        let stuScaleY = 1;
        let stuScaleZ = 1;
        let leftArmRotX = 0;
        let rightArmRotX = 0;
        let leftArmRotZ = Math.sin(t * 3.1) * 0.2;
        let rightArmRotZ = -Math.sin(t * 3.1) * 0.2;
        let browTilt = currentAnger * 0.32;
        nagMouth.visible = false;
        sweatDrop.visible = false;

        bigPupil.position.y = -0.03 + Math.sin(t * 1.8) * 0.012;
        smallPupil.position.y = -0.03 + Math.sin(t * 1.8) * 0.012;

        if (st.animType === "explode") {
          // Cây cầu phát nổ tung & cậu bé văng thẳng về phía mặt người chơi (bức tường thứ 4)
          gapBrick.visible = false;
          redShards.forEach((s) => (s.visible = false));
          dashes.forEach((d) => (d.visible = false));

          const p = Math.min(1, elapsed / 1.4);
          boomSphere.visible = elapsed < 0.85;
          if (boomSphere.visible) {
            const bp = elapsed / 0.85;
            boomSphere.scale.setScalar(0.4 + bp * 7.5);
            boomMat.opacity = Math.max(0, 0.78 * (1 - bp));
          }

          bridgePieces.forEach((bp) => {
            bp.mesh.position.set(
              bp.basePos.x + bp.vel.x * elapsed,
              bp.basePos.y + bp.vel.y * elapsed - elapsed * elapsed * 4.2,
              bp.basePos.z + bp.vel.z * elapsed
            );
            bp.mesh.rotation.set(
              bp.spin.x * elapsed,
              bp.spin.y * elapsed,
              bp.spin.z * elapsed
            );
          });

          fireDebris.forEach((f, idx) => {
            f.mesh.visible = elapsed < 1.3;
            f.mesh.position.set(
              0.1 + f.dir.x * elapsed,
              bridgeY + f.dir.y * elapsed - elapsed * elapsed * 3.5,
              f.dir.z * elapsed
            );
            f.mesh.rotation.x = elapsed * (6 + idx);
            f.mesh.rotation.y = elapsed * (5 + idx);
            f.mesh.scale.setScalar(Math.max(0.01, 1 - p));
          });

          // Cậu bé xoay người hướng thẳng ra camera (+Z) rồi đập bẹp lên mặt kính!
          if (elapsed < 0.42) {
            const fp = elapsed / 0.42;
            stuX = edgeX + (0.15 - edgeX) * fp;
            stuY = standingY + fp * 0.75 + Math.sin(fp * Math.PI) * 0.6;
            stuZ = fp * 4.05;
            stuRotY = -Math.PI / 2 * fp;
            stuRotX = fp * Math.PI * 2;
            leftArmRotZ = 2.7;
            rightArmRotZ = 2.7;
          } else {
            // Đập bẹp dính vào màn hình rồi trượt nhẹ xuống
            const slideT = elapsed - 0.42;
            stuX = 0.15;
            stuY = 0.85 - Math.min(0.6, slideT * 0.35);
            stuZ = 4.05;
            stuRotY = -Math.PI / 2;
            stuRotX = 0;
            stuScaleX = 1.42;
            stuScaleY = 1.28;
            stuScaleZ = 0.32;
            leftArmRotZ = 2.5;
            rightArmRotZ = 2.5;
            browTilt = 0.55;
            nagMouth.visible = true;
            nagMouth.scale.set(0.6, 1.35, 1.35);
          }
        } else if (st.animType === "correct") {
          gapBrick.visible = true;
          redShards.forEach((s) => (s.visible = false));

          if (elapsed < 0.4) {
            const p = elapsed / 0.4;
            const drop = 1 - Math.pow(1 - p, 2);
            gapBrick.position.set(gapX, 2.5 - drop * (2.5 - bridgeY), 0);
            gapBrick.scale.set(1, 1, 1);
          } else if (elapsed < 0.65) {
            const p = (elapsed - 0.4) / 0.25;
            const squash = Math.sin(p * Math.PI) * 0.22;
            gapBrick.position.set(gapX, bridgeY - squash * 0.12, 0);
            gapBrick.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
          } else {
            gapBrick.position.set(gapX, bridgeY, 0);
            gapBrick.scale.set(1, 1, 1);
          }

          if (elapsed >= 0.35 && elapsed < 0.98) {
            const p = (elapsed - 0.35) / 0.63;
            stuX = edgeX + (gapX - edgeX) * p;
            stuY = standingY + Math.sin(p * Math.PI) * 1.15;
            leftArmRotZ = 2.6;
            rightArmRotZ = 2.6;
            if (st.streak >= 2) {
              stuRotZ = -p * Math.PI * 2;
            } else {
              stuRotZ = -Math.sin(p * Math.PI) * 0.22;
            }
          } else if (elapsed >= 0.98) {
            stuX = gapX;
            const bounceP = Math.min(1, (elapsed - 0.98) / 0.24);
            const landSquash = Math.sin(bounceP * Math.PI) * 0.18;
            stuScaleX = 1 + landSquash;
            stuScaleY = 1 - landSquash;
            stuY = standingY + Math.abs(Math.sin(t * 4.5)) * 0.1;
            leftArmRotZ = 2.4 + Math.sin(t * 8) * 0.25;
            rightArmRotZ = 2.4 - Math.sin(t * 8) * 0.25;
          }
        } else if (st.animType === "wrong") {
          gapBrick.visible = false;

          // Gạch đỏ vỡ tụt xuống hố
          redShards.forEach((shard, idx) => {
            shard.visible = elapsed < 1.25;
            if (elapsed < 0.28) {
              const p = elapsed / 0.28;
              const offset = (idx - 1) * 0.34;
              shard.position.set(gapX + offset, 2.3 - p * (2.3 - bridgeY), 0);
              shard.rotation.set(0, 0, 0);
            } else {
              const dt = elapsed - 0.28;
              const dir = idx - 1;
              shard.position.set(
                gapX + dir * (0.34 + dt * 0.55),
                bridgeY - dt * dt * 4.5,
                (idx === 1 ? 0.25 : -0.18) * dt
              );
              shard.rotation.x = dt * (3 + idx);
              shard.rotation.z = dt * dir * 5;
            }
          });

          // Cậu bé giơ 2 tay lên cao, cau mày, lắc đầu & mồm cằn nhằn tức tối!
          const nagShake = Math.sin(t * 24);
          stuX = edgeX + Math.sin(t * 14) * 0.04;
          stuY = standingY + Math.abs(Math.sin(t * 12)) * 0.12;
          stuRotY = -0.35 + Math.sin(t * 14) * 0.22; // Quay nhẹ về phía người chơi cằn nhằn
          stuRotZ = nagShake * 0.09;
          leftArmRotZ = 2.75 + nagShake * 0.3;
          rightArmRotZ = 2.75 - nagShake * 0.3;
          leftArmRotX = 0.35;
          rightArmRotX = -0.35;
          browTilt = 0.52;
          nagMouth.visible = true;
          nagMouth.scale.set(0.55, 0.55 + Math.abs(Math.sin(t * 18)) * 0.85, 1.15);
          sweatDrop.visible = elapsed < 1.1;
          sweatDrop.position.y = 0.78 - (elapsed % 0.45) * 0.5;
        } else {
          gapBrick.visible = false;
          redShards.forEach((s) => (s.visible = false));
        }

        student.position.set(stuX, stuY, stuZ);
        student.rotation.set(stuRotX, stuRotY, stuRotZ);
        student.scale.set(stuScaleX, stuScaleY, stuScaleZ);

        leftShoulder.rotation.set(leftArmRotX, 0, leftArmRotZ);
        rightShoulder.rotation.set(rightArmRotX, 0, rightArmRotZ);
        leftBrow.rotation.x = -browTilt;
        rightBrow.rotation.x = browTilt;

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
      <div className="h-[152px] w-full sm:h-[164px]">
        <SvgBridgeFallback
          event={event}
          eventTrigger={eventTrigger}
          streak={streak}
          wrongCount={wrongCount}
          showHint={showHint}
        />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="h-[152px] w-full sm:h-[164px]"
      aria-label="Tiểu cảnh 3D Cầu Chỗ Trống"
    />
  );
}
