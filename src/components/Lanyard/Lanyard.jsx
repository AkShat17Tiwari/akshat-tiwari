'use client';

import { useEffect, useRef, useState, useMemo } from 'react';
import { Canvas, extend, useFrame } from '@react-three/fiber';
import { useGLTF, useTexture, Environment, Lightformer } from '@react-three/drei';
import { BallCollider, CuboidCollider, Physics, RigidBody, useRopeJoint, useSphericalJoint } from '@react-three/rapier';
import { MeshLineGeometry, MeshLineMaterial } from 'meshline';
import * as THREE from 'three';

// 🧩 Card model from public/
const cardGLB = '/models/card.glb';
// 🧩 Lanyard texture from src
import lanyard from '../../assets/Lanyard/lanyard.png';

extend({ MeshLineGeometry, MeshLineMaterial });

// 🎨 Generate a professional card texture via Canvas
function useCardCanvasTexture(photoUrl) {
  const [canvasTexture, setCanvasTexture] = useState(null);

  useEffect(() => {
    const canvas = document.createElement('canvas');
    const W = 512;
    const H = 720;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    const photo = new Image();
    photo.crossOrigin = 'anonymous';
    photo.src = photoUrl;

    photo.onload = () => {
      // Offset to compensate for card UV mapping
      // The front of the card occupies the left half of the 512x512 texture (0 to 256).
      // Therefore, the exact center of the front face is 128.
      const CX = 128; 

      // === 1. AURORA MESH GRADIENT BACKGROUND ===
      // Base dark color
      ctx.fillStyle = '#05050a';
      ctx.fillRect(0, 0, W, H);

      // Aurora blobs (Radial gradients)
      const addBlob = (x, y, r, r2, color) => {
        const grad = ctx.createRadialGradient(x, y, r, x, y, r2);
        grad.addColorStop(0, color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
      };

      // Top right cyan (centered relative to CX)
      addBlob(CX + 100, 50, 0, 400, 'rgba(0, 255, 220, 0.4)');
      // Middle left purple/blue
      addBlob(CX - 100, 300, 0, 500, 'rgba(110, 86, 255, 0.35)');
      // Bottom center pink/magenta
      addBlob(CX, H, 0, 450, 'rgba(255, 42, 133, 0.25)');

      // Glass overlay to blend the aurora
      ctx.fillStyle = 'rgba(10, 12, 20, 0.4)';
      ctx.fillRect(0, 0, W, H);

      // === 2. SUBTLE NOISE TEXTURE (Matte Finish) ===
      ctx.fillStyle = 'rgba(255, 255, 255, 0.02)';
      for (let i = 0; i < W; i += 4) {
        for (let j = 0; j < H; j += 4) {
          if (Math.random() > 0.5) ctx.fillRect(i, j, 2, 2);
        }
      }

      // === 3. PREMIUM PROFILE PHOTO ===
      const cy = 250;
      const radius = 115;

      // Soft glow behind photo
      const photoGlow = ctx.createRadialGradient(CX, cy, radius - 20, CX, cy, radius + 50);
      photoGlow.addColorStop(0, 'rgba(255, 255, 255, 0.15)');
      photoGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = photoGlow;
      ctx.beginPath();
      ctx.arc(CX, cy, radius + 50, 0, Math.PI * 2);
      ctx.fill();

      // Outer metallic ring
      const ringGrad = ctx.createLinearGradient(CX - radius, cy - radius, CX + radius, cy + radius);
      ringGrad.addColorStop(0, 'rgba(255, 255, 255, 0.8)');
      ringGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.1)');
      ringGrad.addColorStop(1, 'rgba(255, 255, 255, 0.5)');
      ctx.strokeStyle = ringGrad;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(CX, cy, radius + 6, 0, Math.PI * 2);
      ctx.stroke();

      // Inner white backing to make the white background of the portrait look like a studio backdrop
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(CX, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      // Clip and draw photo
      ctx.save();
      ctx.beginPath();
      ctx.arc(CX, cy, radius, 0, Math.PI * 2);
      ctx.clip();
      
      const imgAspect = photo.width / photo.height;
      let drawW, drawH, drawX, drawY;
      if (imgAspect > 1) {
        drawH = radius * 2;
        drawW = drawH * imgAspect;
      } else {
        drawW = radius * 2;
        drawH = drawW / imgAspect;
      }
      drawX = CX - drawW / 2;
      drawY = cy - drawH / 2;
      
      ctx.drawImage(photo, drawX, drawY, drawW, drawH);
      ctx.restore();

      // === 4. ELEGANT TYPOGRAPHY ===
      const nameY = cy + radius + 40;
      
      // Name
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 46px "Inter", "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.letterSpacing = '1px'; // Note: letterSpacing works in newer canvas APIs
      
      // Soft text shadow for depth
      ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;
      
      ctx.fillText('AKSHAT', CX, nameY);
      ctx.fillText('TIWARI', CX, nameY + 50);
      
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      // === 5. FROSTED GLASS ROLE PILL ===
      const badgeY = nameY + 130;
      const badgeText = 'FULL STACK DEVELOPER';
      ctx.font = '600 13px "Inter", "Segoe UI", Arial, sans-serif';
      const badgeW = ctx.measureText(badgeText).width + 50;
      const badgeH = 34;
      const badgeX = CX - badgeW / 2;

      // Pill shadow
      ctx.shadowColor = 'rgba(0, 0, 0, 0.2)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 5;
      
      // Pill Background (Translucent White)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.beginPath();
      ctx.roundRect(badgeX, badgeY - badgeH/2, badgeW, badgeH, badgeH/2);
      ctx.fill();
      ctx.shadowColor = 'transparent';

      // Pill Border (Glossy highlight)
      const pillBorder = ctx.createLinearGradient(badgeX, badgeY - badgeH/2, badgeX, badgeY + badgeH/2);
      pillBorder.addColorStop(0, 'rgba(255, 255, 255, 0.5)');
      pillBorder.addColorStop(1, 'rgba(255, 255, 255, 0.05)');
      ctx.strokeStyle = pillBorder;
      ctx.lineWidth = 1;
      ctx.stroke();

      // Pill Text
      ctx.fillStyle = '#ffffff';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, CX, badgeY);

      // === 6. MINIMALIST ACCENTS ===
      // Top elegant label
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.font = '500 10px "Inter", "Segoe UI", Arial, sans-serif';
      ctx.letterSpacing = '3px';
      ctx.fillText('PORTFOLIO ACCESS', CX, 55);

      // Bottom minimalist barcode line
      const bcY = H - 60;
      const bcW = 120;
      const bcGrad = ctx.createLinearGradient(CX - bcW/2, 0, CX + bcW/2, 0);
      bcGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      bcGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.5)');
      bcGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      
      ctx.fillStyle = bcGrad;
      ctx.fillRect(CX - bcW/2, bcY, bcW, 1);
      
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.font = '400 9px "Inter", "Segoe UI", Arial, sans-serif';
      ctx.letterSpacing = '2px';
      ctx.fillText('EST. 2026', CX, bcY + 15);

      // Create Three.js texture
      const tex = new THREE.CanvasTexture(canvas);
      tex.flipY = false;
      tex.needsUpdate = true;
      setCanvasTexture(tex);
    };

    photo.onerror = () => {
      // Fallback: solid dark card
      ctx.fillStyle = '#0c1333';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 38px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('AKSHAT TIWARI', W / 2, H / 2);
      const tex = new THREE.CanvasTexture(canvas);
      tex.flipY = false;
      tex.needsUpdate = true;
      setCanvasTexture(tex);
    };
  }, [photoUrl]);

  return canvasTexture;
}

export default function Lanyard({ position = [0, 0, 30], gravity = [0, -40, 0], fov = 20, transparent = true }) {
  return (
    <div className="relative z-0 w-full h-screen flex justify-center items-center transform scale-100 origin-center">
      <Canvas
        camera={{ position: position, fov: fov }}
        gl={{ alpha: transparent }}
        onCreated={({ gl }) => gl.setClearColor(new THREE.Color(0x000000), transparent ? 0 : 1)}
      >
        <ambientLight intensity={Math.PI} />
        <Physics gravity={gravity} timeStep={1 / 60}>
          <Band />
        </Physics>
        <Environment blur={0.75}>
          <Lightformer intensity={2} color="white" position={[0, -1, 5]} rotation={[0, 0, Math.PI / 3]} scale={[100, 0.1, 1]} />
          <Lightformer intensity={3} color="white" position={[-1, -1, 1]} rotation={[0, 0, Math.PI / 3]} scale={[100, 0.1, 1]} />
          <Lightformer intensity={3} color="white" position={[1, 1, 1]} rotation={[0, 0, Math.PI / 3]} scale={[100, 0.1, 1]} />
          <Lightformer intensity={10} color="white" position={[-10, 0, 14]} rotation={[0, Math.PI / 2, Math.PI / 3]} scale={[100, 10, 1]} />
        </Environment>
      </Canvas>
    </div>
  );
}

function Band({ maxSpeed = 50, minSpeed = 0 }) {
  const band = useRef(), fixed = useRef(), j1 = useRef(), j2 = useRef(), j3 = useRef(), card = useRef();
  const vec = new THREE.Vector3(), ang = new THREE.Vector3(), rot = new THREE.Vector3(), dir = new THREE.Vector3();
  const segmentProps = { type: 'dynamic', canSleep: true, colliders: false, angularDamping: 4, linearDamping: 4 };

  const { nodes, materials } = useGLTF(cardGLB);
  const texture = useTexture(lanyard);
  const cardCanvasTexture = useCardCanvasTexture('/akshat-profile.jpg');
  const [curve] = useState(() => new THREE.CatmullRomCurve3([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]));
  const [dragged, drag] = useState(false);
  const [hovered, hover] = useState(false);
  const [isSmall, setIsSmall] = useState(() => typeof window !== 'undefined' && window.innerWidth < 1024);

  useRopeJoint(fixed, j1, [[0, 0, 0], [0, 0, 0], 1]);
  useRopeJoint(j1, j2, [[0, 0, 0], [0, 0, 0], 1]);
  useRopeJoint(j2, j3, [[0, 0, 0], [0, 0, 0], 1]);
  useSphericalJoint(j3, card, [[0, 0, 0], [0, 1.50, 0]]);

  useEffect(() => {
    if (hovered) {
      document.body.style.cursor = dragged ? 'grabbing' : 'grab';
      return () => void (document.body.style.cursor = 'auto');
    }
  }, [hovered, dragged]);

  useEffect(() => {
    const handleResize = () => {
      setIsSmall(window.innerWidth < 1024);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useFrame((state, delta) => {
    if (dragged) {
      vec.set(state.pointer.x, state.pointer.y, 0.5).unproject(state.camera);
      dir.copy(vec).sub(state.camera.position).normalize();
      vec.add(dir.multiplyScalar(state.camera.position.length()));
      [card, j1, j2, j3, fixed].forEach((ref) => ref.current?.wakeUp());
      card.current?.setNextKinematicTranslation({ x: vec.x - dragged.x, y: vec.y - dragged.y, z: vec.z - dragged.z });
    }
    if (fixed.current) {
      [j1, j2].forEach((ref) => {
        if (!ref.current.lerped) ref.current.lerped = new THREE.Vector3().copy(ref.current.translation());
        const clampedDistance = Math.max(0.1, Math.min(1, ref.current.lerped.distanceTo(ref.current.translation())));
        ref.current.lerped.lerp(ref.current.translation(), delta * (minSpeed + clampedDistance * (maxSpeed - minSpeed)));
      });
      curve.points[0].copy(j3.current.translation());
      curve.points[1].copy(j2.current.lerped);
      curve.points[2].copy(j1.current.lerped);
      curve.points[3].copy(fixed.current.translation());
      band.current.geometry.setPoints(curve.getPoints(32));
      ang.copy(card.current.angvel());
      rot.copy(card.current.rotation());
      card.current.setAngvel({ x: ang.x, y: ang.y - rot.y * 0.25, z: ang.z });
    }
  });

  curve.curveType = 'chordal';
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;

  // Use canvas texture if ready, else fallback to original material
  const cardMaterial = cardCanvasTexture
    ? <meshPhysicalMaterial map={cardCanvasTexture} map-anisotropy={16} clearcoat={1} clearcoatRoughness={0.15} roughness={0.3} metalness={0.1} />
    : <meshPhysicalMaterial map={materials.base.map} map-anisotropy={16} clearcoat={1} clearcoatRoughness={0.15} roughness={0.9} metalness={0.8} />;

  return (
    <>
      <group position={[0, 4, 0]}>
        <RigidBody ref={fixed} {...segmentProps} type="fixed" />
        <RigidBody position={[0.5, 0, 0]} ref={j1} {...segmentProps}>
          <BallCollider args={[0.1]} />
        </RigidBody>
        <RigidBody position={[1, 0, 0]} ref={j2} {...segmentProps}>
          <BallCollider args={[0.1]} />
        </RigidBody>
        <RigidBody position={[1.5, 0, 0]} ref={j3} {...segmentProps}>
          <BallCollider args={[0.1]} />
        </RigidBody>
        <RigidBody position={[2, 0, 0]} ref={card} {...segmentProps} type={dragged ? 'kinematicPosition' : 'dynamic'}>
          <CuboidCollider args={[0.8, 1.125, 0.01]} />
          <group
            scale={2.25}
            position={[0, -1.2, -0.05]}
            onPointerOver={() => hover(true)}
            onPointerOut={() => hover(false)}
            onPointerUp={(e) => (e.target.releasePointerCapture(e.pointerId), drag(false))}
            onPointerDown={(e) => (e.target.setPointerCapture(e.pointerId), drag(new THREE.Vector3().copy(e.point).sub(vec.copy(card.current.translation()))))}>
            <mesh geometry={nodes.card.geometry}>
              {cardMaterial}
            </mesh>
            <mesh geometry={nodes.clip.geometry} material={materials.metal} material-roughness={0.3} />
            <mesh geometry={nodes.clamp.geometry} material={materials.metal} />
          </group>
        </RigidBody>
      </group>
      <mesh ref={band}>
        <meshLineGeometry />
        <meshLineMaterial
          color="white"
          depthTest={false}
          resolution={isSmall ? [1000, 2000] : [1000, 1000]}
          useMap
          map={texture}
          repeat={[-4, 1]}
          lineWidth={1}
        />
      </mesh>
    </>
  );
}
