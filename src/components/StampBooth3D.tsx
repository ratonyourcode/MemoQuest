"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

export type BoothAnimEvent =
  | "idle"
  | "correct_green"
  | "correct_red"
  | "wrong"
  | "nextDay"
  | "explode";

export interface StampBooth3DProps {
  event: BoothAnimEvent;
  eventTrigger: number;
  dueCount: number;
  wrongCount: number;
}

const COLORS = {
  terracotta: 0xd97757,
  angryRed: 0xd93829,
  cream: 0xf5f2eb,
  creamLight: 0xfffdf8,
  desk: 0xe3dac9,
  wood: 0xb68b60,
  charcoal: 0x2d2b28,
  sage: 0x6b8e78,
  mustard: 0xe2a84b,
  windowSky: 0xebe4d4,
};

function getOfficerFaceHex(wrongCount: number): string {
  if (wrongCount <= 0) return "#FFFDF8";
  if (wrongCount === 1) return "#FAD4C8";
  if (wrongCount === 2) return "#EE8F79";
  return "#D93829";
}

function SvgBoothFallback({
  event,
  dueCount,
  wrongCount,
}: StampBooth3DProps) {
  const faceHex = getOfficerFaceHex(wrongCount);
  const isWrong = event === "wrong";
  const isExplode = event === "explode";

  return (
    <div className="flex h-full w-full items-center justify-center">
      <svg
        viewBox="0 0 300 145"
        className="h-[142px] w-[290px]"
        aria-label="Trạm Soi Bẫy 3D"
      >
        {/* Khung cửa sổ phía sau */}
        <rect
          x="105"
          y="10"
          width="90"
          height="56"
          rx="8"
          fill="#EBE4D4"
          stroke="#C9B59B"
          strokeWidth="3"
        />
        {event === "nextDay" && (
          <circle cx="150" cy="30" r="10" fill="#E2A84B" />
        )}

        {isExplode ? (
          <g>
            <circle cx="150" cy="84" r="60" fill="#E2A84B" opacity="0.35" />
            <circle cx="150" cy="84" r="38" fill="#D93829" opacity="0.4" />
            <rect x="44" y="34" width="26" height="32" rx="4" fill="#FFFDF8" transform="rotate(-24 57 50)" />
            <rect x="226" y="30" width="26" height="32" rx="4" fill="#FFFDF8" transform="rotate(28 239 46)" />
          </g>
        ) : (
          <>
            {/* Cán Bộ Soi Lỗi Đất Sét đeo kính tròn to */}
            <g transform="translate(150, 62)">
              <circle cx="0" cy="0" r="22" fill={faceHex} stroke="#CFC4B0" strokeWidth="2" />
              <g transform={isWrong ? "rotate(12)" : undefined}>
                <circle cx="-9" cy="-2" r="8" fill="#FFFFFF" stroke="#2D2B28" strokeWidth="2.2" />
                <circle cx="-8" cy="-2" r="3" fill="#2D2B28" />
                <circle cx="9" cy="-2" r="8" fill="#FFFFFF" stroke="#2D2B28" strokeWidth="2.2" />
                <circle cx="8" cy="-2" r="2.5" fill="#2D2B28" />
                <line x1="-1" y1="-2" x2="1" y2="-2" stroke="#2D2B28" strokeWidth="2" />
              </g>
              {/* Lông mày nhướn nghi ngờ */}
              <line x1="-15" y1="-13" x2="-4" y2="-11" stroke="#2D2B28" strokeWidth="2.5" strokeLinecap="round" />
              <line x1="4" y1="-15" x2="15" y2="-11" stroke="#2D2B28" strokeWidth="2.5" strokeLinecap="round" />
            </g>

            {/* Bàn quầy kiểm duyệt */}
            <rect x="20" y="92" width="260" height="36" rx="8" fill="#E3DAC9" />
            {/* Khay xanh & khay đỏ */}
            <rect x="34" y="84" width="44" height="14" rx="4" fill="#6B8E78" />
            <rect x="222" y="84" width="44" height="14" rx="4" fill="#D97757" />
            {/* Đèn báo động */}
            <circle
              cx="204"
              cy="84"
              r="7"
              fill={isWrong ? "#D93829" : "#9E9589"}
            />
            {/* Chồng hồ sơ đến hạn */}
            {dueCount > 0 && (
              <rect
                x="126"
                y="84"
                width="48"
                height="12"
                rx="3"
                fill="#FFFDF8"
                stroke="#CFC4B0"
                strokeWidth="1.5"
              />
            )}
          </>
        )}
      </svg>
    </div>
  );
}

export default function StampBooth3D({
  event,
  eventTrigger,
  dueCount,
  wrongCount,
}: StampBooth3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const stateRef = useRef({
    event,
    eventTrigger,
    dueCount,
    wrongCount,
    animType: "idle" as BoothAnimEvent,
    animStart: 0,
  });

  useEffect(() => {
    const now = performance.now() / 1000;
    stateRef.current.dueCount = dueCount;
    stateRef.current.wrongCount = wrongCount;
    stateRef.current.event = event;

    if (eventTrigger !== stateRef.current.eventTrigger) {
      stateRef.current.eventTrigger = eventTrigger;
      stateRef.current.animType = event;
      stateRef.current.animStart = now;
    } else if (event === "idle") {
      stateRef.current.animType = "idle";
    }
  }, [event, eventTrigger, dueCount, wrongCount]);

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
      camera.position.set(0, 1.5, 5.2);
      camera.lookAt(0, 0.15, 0);

      // Ánh sáng studio ấm
      scene.add(new THREE.HemisphereLight(0xfff9f0, 0xd8cbb8, 1.38));
      const keyLight = new THREE.DirectionalLight(0xfff4e2, 1.24);
      keyLight.position.set(3.2, 5, 4);
      scene.add(keyLight);
      const rimLight = new THREE.DirectionalLight(0xf5f2eb, 0.42);
      rimLight.position.set(-3.2, 2, -2);
      scene.add(rimLight);

      const deskMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: COLORS.desk,
          roughness: 0.86,
          metalness: 0.04,
        })
      );
      const woodMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: COLORS.wood,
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
      const paperMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: COLORS.creamLight,
          roughness: 0.86,
          metalness: 0.03,
          emissive: new THREE.Color(0x000000),
          emissiveIntensity: 0,
        })
      );
      const whiteEyeMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          roughness: 0.72,
          metalness: 0.02,
        })
      );

      // Nhóm toàn bộ quầy kiểm duyệt
      const boothGroup = new THREE.Group();
      scene.add(boothGroup);

      // Khung cửa sổ phía sau + Mặt Trời vàng & Mặt Trăng kem quay vèo khi Demo (+1 ngày)
      const windowFrame = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.1, 1.35, 0.12)),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: COLORS.windowSky,
            roughness: 0.9,
            metalness: 0,
          })
        )
      );
      windowFrame.position.set(0, 0.88, -1.35);
      boothGroup.add(windowFrame);

      const frameBarH = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.2, 0.1, 0.16)),
        woodMat
      );
      frameBarH.position.set(0, 1.55, -1.32);
      const frameBarB = frameBarH.clone();
      frameBarB.position.set(0, 0.22, -1.32);
      boothGroup.add(frameBarH, frameBarB);

      const celestialOrbit = new THREE.Group();
      celestialOrbit.position.set(0, 0.65, -1.12);
      celestialOrbit.visible = false;
      scene.add(celestialOrbit);

      const sunMesh = new THREE.Mesh(
        trackGeo(new THREE.IcosahedronGeometry(0.24, 1)),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: COLORS.mustard,
            emissive: new THREE.Color(COLORS.mustard),
            emissiveIntensity: 0.4,
            roughness: 0.8,
            metalness: 0.05,
          })
        )
      );
      sunMesh.position.set(0, 0.82, 0);
      const moonMesh = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.19, 14, 14)),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: COLORS.creamLight,
            emissive: new THREE.Color(0xfff4d6),
            emissiveIntensity: 0.25,
            roughness: 0.85,
            metalness: 0.04,
          })
        )
      );
      moonMesh.position.set(0, -0.82, 0);
      celestialOrbit.add(sunMesh, moonMesh);

      // Bàn quầy kiểm duyệt đất sét
      const desk = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(4.4, 0.56, 1.5)),
        deskMat
      );
      desk.position.set(0, -0.64, 0.15);
      boothGroup.add(desk);

      // 2 khay hồ sơ: Xanh (trái) & Đỏ (phải)
      const trayGeo = trackGeo(new THREE.BoxGeometry(0.95, 0.16, 0.82));
      const greenTray = new THREE.Mesh(trayGeo, sageMat);
      greenTray.position.set(-1.55, -0.28, 0.2);
      const redTray = new THREE.Mesh(trayGeo, terracottaMat);
      redTray.position.set(1.55, -0.28, 0.2);
      boothGroup.add(greenTray, redTray);

      // Đèn báo động nhỏ trên bàn (chớp đỏ xoay tít khi Sai)
      const alarmGroup = new THREE.Group();
      alarmGroup.position.set(0.88, -0.32, 0.52);
      const alarmBase = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.14, 0.17, 0.1, 14)),
        charcoalMat
      );
      const alarmDomeMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xa79e92,
          emissive: new THREE.Color(0x000000),
          emissiveIntensity: 0,
          roughness: 0.45,
          metalness: 0.08,
        })
      );
      const alarmDome = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.12, 14, 12)),
        alarmDomeMat
      );
      alarmDome.position.y = 0.1;
      const alarmBar = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.28, 0.04, 0.04)),
        trackMat(
          new THREE.MeshBasicMaterial({
            color: COLORS.angryRed,
            transparent: true,
            opacity: 0,
          })
        )
      );
      alarmBar.position.y = 0.12;
      alarmGroup.add(alarmBase, alarmDome, alarmBar);
      boothGroup.add(alarmGroup);

      // Chồng hồ sơ đến hạn kiểm duyệt (nhảy tưng tưng khi Demo +1 ngày)
      const stackGroup = new THREE.Group();
      stackGroup.position.set(-0.88, -0.32, 0.5);
      boothGroup.add(stackGroup);
      const sheetGeo = trackGeo(new THREE.BoxGeometry(0.56, 0.05, 0.44));
      const stackSheets = [0, 1, 2, 3].map((i) => {
        const s = new THREE.Mesh(sheetGeo, paperMat);
        s.position.y = i * 0.06;
        s.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.06;
        stackGroup.add(s);
        return s;
      });

      // Tờ hồ sơ đang soi ở chính giữa bàn
      const activeDossier = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.76, 0.05, 0.58)),
        paperMat
      );
      activeDossier.position.set(0, -0.32, 0.36);
      boothGroup.add(activeDossier);

      // Khói đen bốc lên từ hồ sơ khi duyệt sai
      const blackSmokeMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: COLORS.charcoal,
          roughness: 0.95,
          metalness: 0,
          transparent: true,
          opacity: 0.85,
        })
      );
      const smokePuffs = [0, 1, 2].map(() => {
        const p = new THREE.Mesh(
          trackGeo(new THREE.IcosahedronGeometry(0.14, 1)),
          blackSmokeMat
        );
        p.visible = false;
        boothGroup.add(p);
        return p;
      });

      // Nhân vật: Cán Bộ Soi Lỗi Đất Sét Mắt Lồi đeo kính tròn to
      const calmColor = new THREE.Color(COLORS.creamLight);
      const angryColor = new THREE.Color(COLORS.angryRed);
      const officerMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: calmColor.clone(),
          roughness: 0.85,
          metalness: 0.04,
          emissive: new THREE.Color(0x000000),
          emissiveIntensity: 0,
        })
      );

      const officer = new THREE.Group();
      officer.position.set(0, 0.2, -0.35);
      boothGroup.add(officer);

      const torso = new THREE.Mesh(
        trackGeo(new THREE.CapsuleGeometry(0.32, 0.32, 8, 16)),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: COLORS.charcoal,
            roughness: 0.88,
            metalness: 0.04,
          })
        )
      );
      torso.position.y = -0.22;
      officer.add(torso);

      const headGroup = new THREE.Group();
      headGroup.position.y = 0.36;
      officer.add(headGroup);

      const headMesh = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.35, 18, 18)),
        officerMat
      );
      headGroup.add(headMesh);

      // Mắt lồi lệch cỡ
      const eyeL = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.115, 14, 14)),
        whiteEyeMat
      );
      eyeL.position.set(-0.13, 0.03, 0.31);
      const pupL = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.05, 10, 10)),
        charcoalMat
      );
      pupL.position.set(-0.13, 0.01, 0.4);

      const eyeR = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.09, 14, 14)),
        whiteEyeMat
      );
      eyeR.position.set(0.13, 0.03, 0.31);
      const pupR = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.042, 10, 10)),
        charcoalMat
      );
      pupR.position.set(0.13, 0.01, 0.39);
      headGroup.add(eyeL, pupL, eyeR, pupR);

      // Kính tròn to (có thể nghiêng lệch xệch khi tức!)
      const glassesGroup = new THREE.Group();
      glassesGroup.position.set(0, 0.03, 0.37);
      const rimGeo = trackGeo(new THREE.TorusGeometry(0.135, 0.024, 8, 22));
      const rimL = new THREE.Mesh(rimGeo, charcoalMat);
      rimL.position.x = -0.14;
      const rimR = new THREE.Mesh(rimGeo, charcoalMat);
      rimR.position.x = 0.14;
      const bridge = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.08, 0.026, 0.026)),
        charcoalMat
      );
      glassesGroup.add(rimL, rimR, bridge);
      headGroup.add(glassesGroup);

      // 2 lông mày (mặc định nhướn 1 bên nghi ngờ 🤨)
      const browGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.042, 0.045));
      const browL = new THREE.Mesh(browGeo, charcoalMat);
      browL.position.set(-0.14, 0.21, 0.33);
      const browR = new THREE.Mesh(browGeo, charcoalMat);
      browR.position.set(0.14, 0.23, 0.33);
      headGroup.add(browL, browR);

      // Tay phải cầm con dấu gỗ
      const stampArm = new THREE.Group();
      stampArm.position.set(0.42, -0.05, 0.25);
      officer.add(stampArm);

      const armMesh = new THREE.Mesh(
        trackGeo(new THREE.CapsuleGeometry(0.065, 0.24, 6, 10)),
        officerMat
      );
      armMesh.position.y = -0.1;
      const stampHandle = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.06, 0.045, 0.22, 12)),
        woodMat
      );
      stampHandle.position.set(0, -0.24, 0.16);
      const stampPad = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.24, 0.08, 0.2)),
        terracottaMat
      );
      stampPad.position.set(0, -0.35, 0.16);
      stampArm.add(armMesh, stampHandle, stampPad);

      // Tay trái (giơ ngón cái khi Đúng / đập bàn khi Sai)
      const leftArm = new THREE.Group();
      leftArm.position.set(-0.42, -0.05, 0.25);
      const leftArmMesh = new THREE.Mesh(
        trackGeo(new THREE.CapsuleGeometry(0.065, 0.24, 6, 10)),
        officerMat
      );
      leftArmMesh.position.y = -0.1;
      leftArm.add(leftArmMesh);
      officer.add(leftArm);

      // Sóng nổ & giấy tờ 3D bay tứ tung khi sập trạm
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

      const flyingPaperGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.03, 0.48));
      const flyingPapers = Array.from({ length: 14 }).map((_, i) => {
        const angle = (i / 14) * Math.PI * 2;
        const mesh = new THREE.Mesh(flyingPaperGeo, paperMat);
        mesh.visible = false;
        scene.add(mesh);
        return {
          mesh,
          dir: new THREE.Vector3(
            Math.cos(angle) * (2.2 + (i % 3)),
            2.0 + (i % 4) * 0.55,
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

        const targetAnger =
          st.animType === "explode" ? 1 : Math.min(1, st.wrongCount / 3);
        currentAnger += (targetAnger - currentAnger) * 0.08;
        officerMat.color.copy(calmColor).lerp(angryColor, currentAnger);
        officerMat.emissive.setHex(COLORS.angryRed);
        officerMat.emissiveIntensity = currentAnger * 0.22;

        // Chồng hồ sơ hiển thị tỷ lệ số thẻ đến hạn
        const visibleStack = Math.min(4, st.dueCount);
        stackSheets.forEach((s, idx) => {
          s.visible = idx < visibleStack;
        });

        // Reset mặc định
        boothGroup.visible = true;
        boothGroup.position.set(0, 0, 0);
        boothGroup.rotation.set(0, 0, 0);
        headGroup.rotation.set(0.14, Math.sin(t * 1.4) * 0.14, 0);
        glassesGroup.rotation.z = currentAnger * 0.12;
        browL.position.y = 0.2;
        browL.rotation.z = -0.14 - currentAnger * 0.25;
        browR.position.y = 0.25; // Nhướn 1 bên lông mày nghi ngờ 🤨
        browR.rotation.z = 0.22 + currentAnger * 0.25;
        stampArm.position.set(0.42, -0.05 + Math.abs(Math.sin(t * 3.8)) * 0.08, 0.25);
        stampArm.rotation.set(0, 0, 0);
        leftArm.rotation.set(0, 0, 0);

        activeDossier.visible = st.dueCount > 0;
        activeDossier.position.set(0, -0.32, 0.36);
        activeDossier.rotation.set(0, 0, 0);
        paperMat.emissive.setHex(0x000000);
        paperMat.emissiveIntensity = 0;

        alarmDomeMat.color.setHex(0xa79e92);
        alarmDomeMat.emissive.setHex(0x000000);
        alarmDomeMat.emissiveIntensity = 0;
        (alarmBar.material as THREE.MeshBasicMaterial).opacity = 0;

        stackGroup.position.y = -0.32;
        celestialOrbit.visible = false;
        smokePuffs.forEach((p) => (p.visible = false));
        boomSphere.visible = false;
        flyingPapers.forEach((f) => (f.mesh.visible = false));

        if (st.animType === "nextDay" && elapsed < 1.1) {
          // Mặt Trời & Mặt Trăng quay vèo qua cửa sổ 0.6s + chồng hồ sơ nhảy tưng tưng
          const p = Math.min(1, elapsed / 0.62);
          celestialOrbit.visible = elapsed < 0.68;
          celestialOrbit.rotation.z = Math.PI * 0.85 - p * Math.PI * 2.1;
          stackGroup.position.y = -0.32 + Math.abs(Math.sin(elapsed * 16)) * 0.22;
        } else if (
          (st.animType === "correct_green" || st.animType === "correct_red") &&
          elapsed < 1.0
        ) {
          const targetX = st.animType === "correct_green" ? -1.55 : 1.55;
          if (elapsed < 0.28) {
            // Cán bộ dập con dấu "CỘP!" dứt khoát
            const p = elapsed / 0.28;
            const slam = Math.sin(p * Math.PI);
            stampArm.position.set(0.42 - slam * 0.35, -0.05 - slam * 0.22, 0.25 + slam * 0.14);
          } else {
            // Hồ sơ phát sáng xanh bay gọn vào khay + Cán bộ gật gù giơ tay
            const fp = Math.min(1, (elapsed - 0.28) / 0.55);
            activeDossier.visible = true;
            activeDossier.position.set(
              targetX * fp,
              -0.32 + Math.sin(fp * Math.PI) * 0.85,
              0.36 - fp * 0.16
            );
            activeDossier.rotation.y = fp * Math.PI;
            paperMat.emissive.setHex(COLORS.sage);
            paperMat.emissiveIntensity = 0.45 * (1 - fp);

            headGroup.rotation.x = Math.sin(elapsed * 12) * 0.16;
            leftArm.rotation.z = 2.4;
          }
        } else if (st.animType === "wrong" && elapsed < 1.25) {
          // Đèn báo động chớp đỏ xoay tít + hồ sơ bốc khói đen + Cán bộ đập bàn lệch kính
          const flash = Math.sin(elapsed * 26) > 0;
          alarmDomeMat.color.setHex(COLORS.angryRed);
          alarmDomeMat.emissive.setHex(COLORS.angryRed);
          alarmDomeMat.emissiveIntensity = flash ? 0.95 : 0.25;
          alarmBar.rotation.y = elapsed * 18;
          (alarmBar.material as THREE.MeshBasicMaterial).opacity = 0.85;

          glassesGroup.rotation.z = 0.32 + Math.sin(elapsed * 20) * 0.08;
          browL.rotation.z = -0.5;
          browR.rotation.z = 0.5;
          headGroup.rotation.y = Math.sin(elapsed * 18) * 0.25;

          // Đập bàn cằn nhằn
          const slam = Math.abs(Math.sin(elapsed * 14));
          stampArm.position.y = -0.05 - slam * 0.18;
          leftArm.rotation.x = -slam * 0.8;

          smokePuffs.forEach((puff, idx) => {
            const sp = Math.min(1, elapsed / 0.95);
            puff.visible = elapsed < 1.0;
            puff.position.set(
              (idx - 1) * 0.22 * sp,
              -0.25 + sp * (0.85 + idx * 0.15),
              0.36
            );
            puff.scale.setScalar(0.5 + Math.sin(sp * Math.PI) * 0.9);
          });
        } else if (st.animType === "explode") {
          // Cả quầy kiểm duyệt phát nổ tung kèm giấy tờ 3D bay tứ tung
          const p = Math.min(1, elapsed / 1.3);
          boothGroup.visible = elapsed < 0.22;
          boomSphere.visible = elapsed < 0.85;
          if (boomSphere.visible) {
            const bp = elapsed / 0.85;
            boomSphere.scale.setScalar(0.5 + bp * 8);
            boomMat.opacity = Math.max(0, 0.78 * (1 - bp));
          }

          flyingPapers.forEach((fp, idx) => {
            fp.mesh.visible = elapsed < 1.35;
            fp.mesh.position.set(
              fp.dir.x * elapsed,
              fp.dir.y * elapsed - elapsed * elapsed * 3.2,
              fp.dir.z * elapsed
            );
            fp.mesh.rotation.set(elapsed * (5 + idx), elapsed * 6, elapsed * 4);
            fp.mesh.scale.setScalar(Math.max(0.01, 1 - p * 0.85));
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
        <SvgBoothFallback
          event={event}
          eventTrigger={eventTrigger}
          dueCount={dueCount}
          wrongCount={wrongCount}
        />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="h-[152px] w-full sm:h-[164px]"
      aria-label="Tiểu cảnh 3D Trạm Soi Bẫy"
    />
  );
}
