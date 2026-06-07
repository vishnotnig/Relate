"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useRef, useMemo, useState, useEffect } from "react";
import * as THREE from "three";

const NODE_COUNT = 60;
const MOBILE_NODE_COUNT = 30;
const BOUNDS = { x: 8, y: 8, z: 4 };
const CONNECTION_DISTANCE = 3.5;
const COLORS = ["#8B5CF6", "#6366F1", "#a78bfa", "#ffffff"];

function Node({ position, velocity }: { position: THREE.Vector3; velocity: THREE.Vector3 }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const color = useMemo(() => COLORS[Math.floor(Math.random() * COLORS.length)], []);
  const radius = useMemo(() => 0.06 + Math.random() * 0.06, []);
  const opacity = useMemo(() => 0.4 + Math.random() * 0.6, []);

  useFrame(() => {
    if (!meshRef.current) return;

    // Update position
    meshRef.current.position.add(velocity);

    // Bounce off bounds
    if (meshRef.current.position.x > BOUNDS.x || meshRef.current.position.x < -BOUNDS.x) {
      velocity.x *= -1;
    }
    if (meshRef.current.position.y > BOUNDS.y || meshRef.current.position.y < -BOUNDS.y) {
      velocity.y *= -1;
    }
    if (meshRef.current.position.z > BOUNDS.z || meshRef.current.position.z < -BOUNDS.z) {
      velocity.z *= -1;
    }
  });

  return (
    <mesh ref={meshRef} position={position}>
      <sphereGeometry args={[radius, 16, 16]} />
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={0.5}
        transparent
        opacity={opacity}
      />
    </mesh>
  );
}

function Connection({ start, end, distance }: { start: THREE.Vector3; end: THREE.Vector3; distance: number }) {
  const opacity = 1 - distance / CONNECTION_DISTANCE;
  const points = [start, end];
  const lineRef = useRef<THREE.Line>(null);

  useFrame(() => {
    if (lineRef.current) {
      const geometry = lineRef.current.geometry as THREE.BufferGeometry;
      geometry.setFromPoints(points);
    }
  });

  return (
    <line ref={lineRef}>
      <bufferGeometry />
      <lineBasicMaterial color="#8B5CF6" transparent opacity={opacity * 0.3} />
    </line>
  );
}

function Scene() {
  const [isMobile, setIsMobile] = useState(false);
  const groupRef = useRef<THREE.Group>(null);

  useEffect(() => {
    setIsMobile(window.innerWidth < 768);
  }, []);

  const nodeCount = isMobile ? MOBILE_NODE_COUNT : NODE_COUNT;

  const nodes = useMemo(() => {
    const result: { position: THREE.Vector3; velocity: THREE.Vector3 }[] = [];
    for (let i = 0; i < nodeCount; i++) {
      const position = new THREE.Vector3(
        (Math.random() - 0.5) * BOUNDS.x * 2,
        (Math.random() - 0.5) * BOUNDS.y * 2,
        (Math.random() - 0.5) * BOUNDS.z * 2
      );
      const velocity = new THREE.Vector3(
        (Math.random() - 0.5) * 0.005,
        (Math.random() - 0.5) * 0.005,
        (Math.random() - 0.5) * 0.005
      );
      result.push({ position, velocity });
    }
    return result;
  }, [nodeCount]);

  const connections = useMemo(() => {
    const result: { start: THREE.Vector3; end: THREE.Vector3; distance: number }[] = [];
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const distance = nodes[i].position.distanceTo(nodes[j].position);
        if (distance < CONNECTION_DISTANCE) {
          result.push({ start: nodes[i].position, end: nodes[j].position, distance });
        }
      }
    }
    return result;
  }, [nodes]);

  useFrame((state, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.05;
    }
  });

  return (
    <group ref={groupRef}>
      {nodes.map((node, i) => (
        <Node key={i} position={node.position} velocity={node.velocity} />
      ))}
      {connections.map((conn, i) => (
        <Connection key={i} start={conn.start} end={conn.end} distance={conn.distance} />
      ))}
    </group>
  );
}

export default function NeuralBackground() {
  return (
    <div className="fixed inset-0 -z-10 pointer-events-none">
      <Canvas camera={{ position: [0, 0, 6], fov: 75 }}>
        <ambientLight intensity={0.5} />
        <pointLight position={[10, 10, 10]} intensity={0.5} />
        <Scene />
      </Canvas>
    </div>
  );
}
