"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

export type TrainAnimEvent = "idle" | "correct" | "wrong" | "explode";

export interface TrainSequence3DProps {
  event: TrainAnimEvent;
  eventTrigger: number;
  filledCount: number; // 0..4 toa đã lắp
  wrongCount: number; // Độ tức của Bác Lái Tàu
}

const COLORS = {
  terracotta: 0xd97757,
  angryRed: 0xd93829,
  cream: 0xf5f2eb,
  creamLight: 0xfffdf8,
  wood: 0xc9b59b,
  charcoal: 0x2d2b28,
  sage: 0x6b8e78,
  mustard: 0xe2a84b,
  emptyCar: 0xe5dec9,
};

function getDriverFaceHex(wrongCount: number): string {
  if (wrongCount <= 0) return "#FFFDF8";
  if (wrongCount === 1) return "#FAD4C8";
  if (wrongCount === 2) return "#EE8F79";
  return "#D93829";
}

function SvgTrainFallback({
  event,
  filledCount,
  wrongCount,
}: TrainSequence3DProps) {
  const faceHex = getDriverFaceHex(wrongCount);
  const isExplode = event === "explode";

  return (
    <div className="flex h-full w-full items-center justify-center">
      <svg
        viewBox="0 0 300 140"
        className="h-[140px] w-[290px]"
        aria-label="Đoàn Tàu Thứ Tự 3D"
      >
        {/* Đường ray gỗ đất sét */}
        <rect x="8" y="110" width="284" height="6" rx="3" fill="#2D2B28" opacity="0.25" />
        {[24, 58, 92, 126, 160, 194, 228, 262].map((x) => (
          <rect key={x} x={x} y="114" width="14" height="6" rx="2" fill="#C9B59B" />
        ))}

        {isExplode ? (
          <g>
            <circle cx="150" cy="74" r="60" fill="#E2A84B" opacity="0.35" />
            <circle cx="150" cy="74" r="38" fill="#D93829" opacity="0.4" />
            <rect x="30" y="42" width="38" height="22" rx="5" fill="#D97757" transform="rotate(-26 49 53)" />
            <rect x="224" y="46" width="34" height="20" rx="5" fill="#E5DEC9" transform="rotate(24 241 56)" />
          </g>
        ) : (
          <g transform={event === "correct" ? "translate(26, 0)" : undefined}>
            {/* 4 toa tàu */}
            {[0, 1, 2, 3].map((i) => {
              const x = 16 + i * 44;
              const filled = i < filledCount;
              const fill =
                event === "correct"
                  ? "#6B8E78"
                  : filled
                    ? "#E2A84B"
                    : "#E5DEC9";
              return (
                <g key={i} transform={`translate(${x}, 78)`}>
                  <rect width="36" height="24" rx="5" fill={fill} stroke="#2D2B28" strokeOpacity="0.15" strokeWidth="1.5" />
                  <circle cx="9" cy="28" r="4.5" fill="#2D2B28" />
                  <circle cx="27" cy="28" r="4.5" fill="#2D2B28" />
                </g>
              );
            })}

            {/* Đầu tàu mini */}
            <g transform="translate(198, 62)">
              {/* Khói ống khói */}
              {event === "wrong" && (
                <circle cx="52" cy="-16" r="11" fill="#2D2B28" opacity="0.82" />
              )}
              {event === "correct" && (
                <circle cx="52" cy="-18" r="9" fill="none" stroke="#FFFDF8" strokeWidth="3.5" />
              )}
              <rect x="44" y="-4" width="14" height="20" rx="3" fill="#2D2B28" />
              <rect x="2" y="14" width="66" height="28" rx="7" fill="#D97757" />
              <rect x="4" y="0" width="32" height="22" rx="5" fill="#C25B3D" />
              {/* Bác Lái Tàu nhô đầu */}
              <circle cx="20" cy="4" r="11" fill={faceHex} stroke="#2D2B28" strokeWidth="1.5" />
              <rect x="9" y="-9" width="22" height="7" rx="3" fill="#2D2B28" />
              <circle cx="17" cy="4" r="3" fill="#FFFFFF" />
              <circle cx="17.8" cy="4" r="1.4" fill="#2D2B28" />
              <circle cx="25" cy="4" r="2.2" fill="#FFFFFF" />
              <circle cx="25.6" cy="4" r="1.1" fill="#2D2B28" />
              <circle cx="18" cy="45" r="6" fill="#2D2B28" />
              <circle cx="50" cy="45" r="6" fill="#2D2B28" />
            </g>
          </g>
        )}
      </svg>
    </div>
  );
}

export default function TrainSequence3D({
  event,
  eventTrigger,
  filledCount,
  wrongCount,
}: TrainSequence3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const stateRef = useRef({
    event,
    eventTrigger,
    filledCount,
    wrongCount,
    animType: "idle" as TrainAnimEvent,
    animStart: 0,
  });

  useEffect(() => {
    const now = performance.now() / 1000;
    stateRef.current.filledCount = filledCount;
    stateRef.current.wrongCount = wrongCount;
    stateRef.current.event = event;

    if (eventTrigger !== stateRef.current.eventTrigger) {
      stateRef.current.eventTrigger = eventTrigger;
      stateRef.current.animType = event;
      stateRef.current.animStart = now;
    } else if (event === "idle") {
      stateRef.current.animType = "idle";
    }
  }, [event, eventTrigger, filledCount, wrongCount]);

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
      const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 45);
      camera.position.set(0, 1.55, 6.2);
      camera.lookAt(0, 0.05, 0);

      // Ánh sáng studio ấm
      scene.add(new THREE.HemisphereLight(0xfff9f0, 0xd8cbb8, 1.38));
      const keyLight = new THREE.DirectionalLight(0xfff4e2, 1.24);
      keyLight.position.set(3.4, 5.2, 4.2);
      scene.add(keyLight);
      const rimLight = new THREE.DirectionalLight(0xf5f2eb, 0.44);
      rimLight.position.set(-3.5, 2, -2);
      scene.add(rimLight);

      // Vật liệu đất sét lì (matte clay)
      const terracottaMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: COLORS.terracotta,
          roughness: 0.85,
          metalness: 0.05,
        })
      );
      const charcoalMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: COLORS.charcoal,
          roughness: 0.85,
          metalness: 0.05,
        })
      );
      const woodMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: COLORS.wood,
          roughness: 0.88,
          metalness: 0.03,
        })
      );
      const mustardMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: COLORS.mustard,
          roughness: 0.84,
          metalness: 0.06,
        })
      );
      const whiteEyeMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.72,
          metalness: 0.02,
        })
      );

      // Đường ray gỗ đất sét trải ngang
      const trackY = -0.78;
      const railGeo = trackGeo(new THREE.BoxGeometry(9.6, 0.08, 0.1));
      const railFront = new THREE.Mesh(railGeo, charcoalMat);
      railFront.position.set(0, trackY + 0.06, 0.34);
      const railBack = new THREE.Mesh(railGeo, charcoalMat);
      railBack.position.set(0, trackY + 0.06, -0.34);
      scene.add(railFront, railBack);

      const tieGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.08, 0.96));
      for (let i = -8; i <= 8; i++) {
        const tie = new THREE.Mesh(tieGeo, woodMat);
        tie.position.set(i * 0.56, trackY, 0);
        scene.add(tie);
      }

      // Nhóm toàn bộ đoàn tàu
      const trainGroup = new THREE.Group();
      scene.add(trainGroup);

      // 4 toa tàu rời (tự tiến sát khớp nối & sáng xanh khi Đúng)
      const carGeo = trackGeo(new THREE.BoxGeometry(0.84, 0.54, 0.68));
      const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 16));
      wheelGeo.rotateX(Math.PI / 2);

      const emptyCarColor = new THREE.Color(COLORS.emptyCar);
      const filledCarColor = new THREE.Color(COLORS.mustard);
      const okCarColor = new THREE.Color(COLORS.sage);

      const carSlots = [0, 1, 2, 3].map((i) => {
        const carGroup = new THREE.Group();
        const mat = trackMat(
          new THREE.MeshStandardMaterial({
            color: emptyCarColor.clone(),
            roughness: 0.85,
            metalness: 0.05,
            emissive: new THREE.Color(0x000000),
            emissiveIntensity: 0,
          })
        );
        const box = new THREE.Mesh(carGeo, mat);
        box.position.y = 0.36;
        carGroup.add(box);

        // Bánh xe toa
        const w1 = new THREE.Mesh(wheelGeo, charcoalMat);
        w1.position.set(-0.24, 0.12, 0.34);
        const w2 = new THREE.Mesh(wheelGeo, charcoalMat);
        w2.position.set(0.24, 0.12, 0.34);
        const w3 = new THREE.Mesh(wheelGeo, charcoalMat);
        w3.position.set(-0.24, 0.12, -0.34);
        const w4 = new THREE.Mesh(wheelGeo, charcoalMat);
        w4.position.set(0.24, 0.12, -0.34);
        carGroup.add(w1, w2, w3, w4);

        const baseX = -2.35 + i * 1.04;
        carGroup.position.set(baseX, trackY + 0.1, 0);
        trainGroup.add(carGroup);
        return { group: carGroup, mat, baseX, wheels: [w1, w2, w3, w4] };
      });

      // Đầu tàu mini đặt phía bên phải
      const locoGroup = new THREE.Group();
      const locoBaseX = 1.92;
      locoGroup.position.set(locoBaseX, trackY + 0.1, 0);
      trainGroup.add(locoGroup);

      const boiler = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.16, 0.62, 0.74)),
        terracottaMat
      );
      boiler.position.set(0.08, 0.42, 0);
      locoGroup.add(boiler);

      const cab = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.62, 0.64, 0.72)),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: 0xc25b3d,
            roughness: 0.85,
            metalness: 0.05,
          })
        )
      );
      cab.position.set(-0.22, 0.76, 0);
      locoGroup.add(cab);

      const chimney = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 0.42, 14)),
        charcoalMat
      );
      chimney.position.set(0.42, 0.9, 0);
      locoGroup.add(chimney);

      const headlight = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 14)),
        mustardMat
      );
      headlight.rotation.z = Math.PI / 2;
      headlight.position.set(0.68, 0.46, 0);
      locoGroup.add(headlight);

      const locoWheels: THREE.Mesh[] = [];
      [-0.32, 0.28].forEach((wx) => {
        [0.36, -0.36].forEach((wz) => {
          const w = new THREE.Mesh(wheelGeo, charcoalMat);
          w.scale.setScalar(1.2);
          w.position.set(wx, 0.15, wz);
          locoGroup.add(w);
          locoWheels.push(w);
        });
      });

      // Nhân vật: Bác Lái Tàu Đất Sét Mắt Lồi nhô đầu lên ở khoang lái
      const calmColor = new THREE.Color(COLORS.creamLight);
      const angryColor = new THREE.Color(COLORS.angryRed);
      const driverMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: calmColor.clone(),
          roughness: 0.85,
          metalness: 0.04,
          emissive: new THREE.Color(0x000000),
          emissiveIntensity: 0,
        })
      );

      const driverGroup = new THREE.Group();
      driverGroup.position.set(-0.22, 1.18, 0);
      locoGroup.add(driverGroup);

      const headMesh = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.24, 16, 16)),
        driverMat
      );
      driverGroup.add(headMesh);

      // Mũ lái tàu (có thể tung lên ăn mừng!)
      const capGroup = new THREE.Group();
      capGroup.position.set(0, 0.19, 0);
      const capCrown = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.22, 0.24, 0.14, 16)),
        charcoalMat
      );
      const capBrim = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.32, 0.04, 0.26)),
        charcoalMat
      );
      capBrim.position.set(0.08, -0.06, 0);
      const capBadge = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.08, 0.06, 0.08)),
        mustardMat
      );
      capBadge.position.set(0.21, 0.01, 0);
      capGroup.add(capCrown, capBrim, capBadge);
      driverGroup.add(capGroup);

      // Mắt lồi lệch cỡ + lông mày cau có
      const eyeL = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.09, 12, 12)),
        whiteEyeMat
      );
      eyeL.position.set(-0.08, 0.03, 0.21);
      const pupL = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.04, 10, 10)),
        charcoalMat
      );
      pupL.position.set(-0.08, 0.03, 0.28);

      const eyeR = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.068, 12, 12)),
        whiteEyeMat
      );
      eyeR.position.set(0.09, 0.03, 0.21);
      const pupR = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.032, 10, 10)),
        charcoalMat
      );
      pupR.position.set(0.09, 0.03, 0.27);

      const browGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.038, 0.04));
      const browL = new THREE.Mesh(browGeo, charcoalMat);
      browL.position.set(-0.08, 0.14, 0.22);
      const browR = new THREE.Mesh(browGeo, charcoalMat);
      browR.position.set(0.09, 0.14, 0.22);
      driverGroup.add(eyeL, pupL, eyeR, pupR, browL, browR);

      // Tay cầm cây còi vàng (vẫy lắc còi khi cằn nhằn)
      const whistleArm = new THREE.Group();
      whistleArm.position.set(0.24, -0.05, 0.18);
      const armStub = new THREE.Mesh(
        trackGeo(new THREE.CapsuleGeometry(0.045, 0.16, 6, 8)),
        driverMat
      );
      armStub.position.y = 0.08;
      const whistle = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.14, 10)),
        mustardMat
      );
      whistle.rotation.z = Math.PI / 2;
      whistle.position.set(0.06, 0.18, 0);
      whistleArm.add(armStub, whistle);
      driverGroup.add(whistleArm);

      // Vòng khói trắng 3D (xếp ĐÚNG) & Đám khói đen BỤP (xếp SAI)
      const whiteSmokeMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.9,
          metalness: 0,
          transparent: true,
          opacity: 0.88,
        })
      );
      const whiteRings = [0, 1, 2].map(() => {
        const ring = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(0.16, 0.055, 8, 18)),
          whiteSmokeMat
        );
        ring.rotation.x = Math.PI / 2;
        ring.visible = false;
        locoGroup.add(ring);
        return ring;
      });

      const blackSmokeMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: COLORS.charcoal,
          roughness: 0.95,
          metalness: 0,
          transparent: true,
          opacity: 0.88,
        })
      );
      const blackPuffs = [0, 1, 2, 3].map(() => {
        const puff = new THREE.Mesh(
          trackGeo(new THREE.IcosahedronGeometry(0.18, 1)),
          blackSmokeMat
        );
        puff.visible = false;
        locoGroup.add(puff);
        return puff;
      });

      // Vụ nổ lớn khi tàu trật ray
      const boomMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: COLORS.mustard,
          transparent: true,
          opacity: 0,
        })
      );
      const boomSphere = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.6, 18, 18)),
        boomMat
      );
      boomSphere.visible = false;
      scene.add(boomSphere);

      const debrisGeo = trackGeo(new THREE.DodecahedronGeometry(0.17, 0));
      const debrisPalette = [
        COLORS.angryRed,
        COLORS.terracotta,
        COLORS.mustard,
        COLORS.charcoal,
        COLORS.creamLight,
      ];
      const debris = Array.from({ length: 16 }).map((_, i) => {
        const angle = (i / 16) * Math.PI * 2;
        const mesh = new THREE.Mesh(
          debrisGeo,
          trackMat(
            new THREE.MeshStandardMaterial({
              color: debrisPalette[i % debrisPalette.length],
              roughness: 0.82,
              metalness: 0.05,
            })
          )
        );
        mesh.visible = false;
        scene.add(mesh);
        return {
          mesh,
          dir: new THREE.Vector3(
            Math.cos(angle) * (2.5 + (i % 3)),
            1.8 + (i % 4) * 0.6,
            Math.sin(angle) * 2.2
          ),
        };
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
      let currentAnger = 0;

      const animate = () => {
        rafId = requestAnimationFrame(animate);
        if (!renderer) return;

        const now = performance.now() / 1000;
        const t = now - startTime;
        const st = stateRef.current;
        const elapsed = now - st.animStart;

        // Độ tức làm Bác Lái Tàu đỏ mặt dần
        const targetAnger =
          st.animType === "explode" ? 1 : Math.min(1, st.wrongCount / 2);
        currentAnger += (targetAnger - currentAnger) * 0.08;
        driverMat.color.copy(calmColor).lerp(angryColor, currentAnger);
        driverMat.emissive.setHex(COLORS.angryRed);
        driverMat.emissiveIntensity = currentAnger * 0.22;

        // Reset mặc định
        trainGroup.position.set(0, 0, 0);
        locoGroup.position.set(locoBaseX, trackY + 0.1 + Math.abs(Math.sin(t * 7)) * 0.025, 0);
        locoGroup.rotation.set(0, 0, 0);
        driverGroup.position.set(-0.22, 1.18, 0);
        driverGroup.rotation.set(0, Math.sin(t * 1.8) * 0.35, 0);
        driverGroup.scale.setScalar(1);
        capGroup.position.set(0, 0.19, 0);
        capGroup.rotation.set(0, 0, 0);
        whistleArm.rotation.set(0, 0, Math.sin(t * 2.5) * 0.15);
        browL.rotation.z = -currentAnger * 0.36;
        browR.rotation.z = currentAnger * 0.36;

        whiteRings.forEach((r) => (r.visible = false));
        blackPuffs.forEach((p) => (p.visible = false));
        boomSphere.visible = false;
        debris.forEach((d) => (d.mesh.visible = false));

        // Cập nhật màu và trạng thái 4 toa tàu
        carSlots.forEach((slot, idx) => {
          slot.group.position.set(slot.baseX, trackY + 0.1, 0);
          slot.group.rotation.set(0, 0, 0);
          const isFilled = idx < st.filledCount;
          if (st.animType === "correct") {
            slot.mat.color.copy(okCarColor);
            slot.mat.emissive.setHex(COLORS.sage);
            slot.mat.emissiveIntensity = 0.25;
            // Toa khít lại với nhau khi khởi hành
            slot.group.position.x = -1.9 + idx * 0.94;
          } else {
            slot.mat.color.copy(isFilled ? filledCarColor : emptyCarColor);
            slot.mat.emissive.setHex(0x000000);
            slot.mat.emissiveIntensity = 0;
            if (isFilled) {
              slot.group.position.y = trackY + 0.12 + Math.sin(t * 5 + idx) * 0.02;
            }
          }
        });

        if (st.animType === "correct") {
          // Đoàn tàu xịt vòng khói trắng, tung mũ và phóng vèo mượt mà
          const driveP = Math.max(0, elapsed - 0.25);
          trainGroup.position.x = driveP * driveP * 3.6;

          const wheelSpin = -elapsed * 14;
          locoWheels.forEach((w) => (w.rotation.z = wheelSpin));
          carSlots.forEach((c) =>
            c.wheels.forEach((w) => (w.rotation.z = wheelSpin))
          );

          // Tung mũ ăn mừng
          const capP = Math.min(1, elapsed / 0.7);
          capGroup.position.y = 0.19 + Math.sin(capP * Math.PI) * 0.65;
          capGroup.rotation.z = -capP * Math.PI * 2;
          whistleArm.rotation.z = 0.8;

          whiteRings.forEach((ring, idx) => {
            const rp = ((elapsed * 1.4 - idx * 0.25) % 1 + 1) % 1;
            ring.visible = elapsed > idx * 0.15;
            ring.position.set(0.42 - rp * 0.85, 1.15 + rp * 1.05, 0);
            ring.scale.setScalar(0.55 + rp * 1.1);
          });
        } else if (st.animType === "wrong" && elapsed < 1.35) {
          // Khựng lại + ống khói xịt khói đen BỤP + Bác Lái Tàu cau mày lắc còi cằn nhằn
          const shake = Math.sin(elapsed * 28) * Math.max(0, 1 - elapsed / 0.8);
          trainGroup.position.x = shake * 0.14;
          carSlots.forEach((c, idx) => {
            c.group.rotation.z = shake * (idx % 2 === 0 ? 0.12 : -0.12);
          });

          browL.rotation.z = -0.5;
          browR.rotation.z = 0.5;
          driverGroup.rotation.y = Math.sin(t * 16) * 0.32;
          whistleArm.rotation.z = 1.2 + Math.sin(t * 26) * 0.55;

          blackPuffs.forEach((puff, idx) => {
            const pp = Math.min(1, elapsed / 0.9);
            puff.visible = elapsed < 0.95;
            puff.position.set(
              0.42 + (idx - 1.5) * 0.24 * pp,
              1.18 + pp * (0.95 + idx * 0.14),
              (idx % 2 === 0 ? 0.18 : -0.18) * pp
            );
            puff.scale.setScalar(0.5 + Math.sin(pp * Math.PI) * 1.1);
          });
        } else if (st.animType === "explode") {
          // Đoàn tàu trật ray nổ tung & Bác Lái Tàu bay thẳng vào mặt camera!
          const p = Math.min(1, elapsed / 1.3);
          boomSphere.visible = elapsed < 0.85;
          if (boomSphere.visible) {
            const bp = elapsed / 0.85;
            boomSphere.scale.setScalar(0.5 + bp * 8);
            boomMat.opacity = Math.max(0, 0.78 * (1 - bp));
          }

          carSlots.forEach((c, idx) => {
            c.group.position.set(
              c.baseX + (idx - 1.5) * 1.8 * elapsed,
              trackY + 0.1 + (2.1 + idx * 0.3) * elapsed - elapsed * elapsed * 4.2,
              (idx % 2 === 0 ? 1.2 : -1.2) * elapsed
            );
            c.group.rotation.set(elapsed * 4, elapsed * 3, elapsed * (idx % 2 === 0 ? -5 : 5));
          });

          locoGroup.position.set(
            locoBaseX + elapsed * 1.4,
            trackY + 0.1 + elapsed * 1.8 - elapsed * elapsed * 4.2,
            -elapsed * 0.8
          );
          locoGroup.rotation.set(elapsed * 2, elapsed * 2, -elapsed * 3);

          debris.forEach((d, idx) => {
            d.mesh.visible = elapsed < 1.3;
            d.mesh.position.set(
              d.dir.x * elapsed,
              d.dir.y * elapsed - elapsed * elapsed * 3.4,
              d.dir.z * elapsed
            );
            d.mesh.rotation.x = elapsed * (6 + idx);
            d.mesh.rotation.y = elapsed * 5;
            d.mesh.scale.setScalar(Math.max(0.01, 1 - p));
          });
        }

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
        <SvgTrainFallback
          event={event}
          eventTrigger={eventTrigger}
          filledCount={filledCount}
          wrongCount={wrongCount}
        />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="h-[152px] w-full sm:h-[164px]"
      aria-label="Tiểu cảnh 3D Đoàn Tàu Thứ Tự"
    />
  );
}
