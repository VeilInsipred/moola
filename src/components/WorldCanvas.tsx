import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import * as THREE from 'three';
import type { Category } from '../domain/types';
import type { WorldBuildingSpec, WorldDecorSpec } from '../domain/world';

const SLOT_COORDS: Array<[number, number, number]> = [
  [-2.1, 0, -1.6], // Food
  [0.2, 0, -2.3],  // Transport
  [2.2, 0, -1.3],  // Shopping
  [2.4, 0, 1.0],   // Education
  [0.8, 0, 2.3],   // Bills
  [-1.3, 0, 2.2],  // Leisure
  [-2.5, 0, 0.5],  // Health
  [-0.5, 0, -0.4], // Other
];

function RisingGroup({
  unlocked,
  reducedMotion,
  children,
}: {
  unlocked: boolean;
  reducedMotion: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<THREE.Group>(null);
  const progress = useRef(unlocked ? 1 : 0);

  useFrame((_, delta) => {
    if (!ref.current) return;
    const target = unlocked ? 1 : 0;
    if (reducedMotion) {
      progress.current = target;
    } else {
      progress.current = THREE.MathUtils.lerp(progress.current, target, Math.min(1, delta * 6));
    }
    const s = Math.max(0.001, progress.current);
    ref.current.scale.set(s, s, s);
    ref.current.position.y = (1 - progress.current) * -0.4;
  });

  return <group ref={ref}>{children}</group>;
}

function CategoryBuilding({
  building,
  position,
  isSelected,
  reducedMotion,
  onSelect,
}: {
  building: WorldBuildingSpec;
  position: [number, number, number];
  isSelected: boolean;
  reducedMotion: boolean;
  onSelect: (cat: Category) => void;
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <group
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(building.category);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Foundation pad (always visible as build slot) */}
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <cylinderGeometry args={[0.78, 0.82, 0.08, 12]} />
        <meshStandardMaterial
          color={isSelected ? '#D5F77A' : hovered ? '#E8EBE1' : '#DFE4DA'}
          roughness={0.9}
        />
      </mesh>

      {building.unlocked && (
        <RisingGroup unlocked={building.unlocked} reducedMotion={reducedMotion}>
          {building.category === 'Food' && (
            <group>
              <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.92, 0.72, 0.82]} />
                <meshStandardMaterial color="#F8F7F0" roughness={0.85} />
              </mesh>
              <mesh position={[0, 0.92, 0]} castShadow>
                <boxGeometry args={[1.04, 0.22, 0.94]} />
                <meshStandardMaterial color="#C65D50" roughness={0.8} />
              </mesh>
              <mesh position={[0, 0.56, 0.46]} castShadow>
                <boxGeometry args={[0.72, 0.12, 0.26]} />
                <meshStandardMaterial color="#F5D578" roughness={0.85} />
              </mesh>
            </group>
          )}

          {building.category === 'Transport' && (
            <group>
              <mesh position={[-0.32, 0.36, 0]} castShadow>
                <cylinderGeometry args={[0.04, 0.04, 0.68, 8]} />
                <meshStandardMaterial color="#163D2B" roughness={0.7} />
              </mesh>
              <mesh position={[0.32, 0.36, 0]} castShadow>
                <cylinderGeometry args={[0.04, 0.04, 0.68, 8]} />
                <meshStandardMaterial color="#163D2B" roughness={0.7} />
              </mesh>
              <mesh position={[0, 0.72, 0]} castShadow>
                <boxGeometry args={[0.95, 0.12, 0.58]} />
                <meshStandardMaterial color="#DDE8D3" roughness={0.8} />
              </mesh>
              <mesh position={[0, 0.22, 0.12]} castShadow>
                <boxGeometry args={[0.56, 0.14, 0.24]} />
                <meshStandardMaterial color="#F5D578" roughness={0.85} />
              </mesh>
            </group>
          )}

          {building.category === 'Shopping' && (
            <group>
              <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.88, 0.82, 0.88]} />
                <meshStandardMaterial color="#FFFFFF" roughness={0.85} />
              </mesh>
              <mesh position={[0, 1.04, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                <coneGeometry args={[0.72, 0.42, 4]} />
                <meshStandardMaterial color="#F5D578" roughness={0.82} />
              </mesh>
            </group>
          )}

          {building.category === 'Education' && (
            <group>
              <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
                <boxGeometry args={[1.05, 0.92, 0.76]} />
                <meshStandardMaterial color="#F0EAD6" roughness={0.85} />
              </mesh>
              <mesh position={[0, 1.15, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                <coneGeometry args={[0.82, 0.45, 4]} />
                <meshStandardMaterial color="#163D2B" roughness={0.8} />
              </mesh>
            </group>
          )}

          {building.category === 'Bills' && (
            <group>
              <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.84, 0.78, 0.84]} />
                <meshStandardMaterial color="#E8EBE1" roughness={0.88} />
              </mesh>
              <mesh position={[0, 0.95, 0]} castShadow>
                <boxGeometry args={[0.92, 0.16, 0.92]} />
                <meshStandardMaterial color="#647569" roughness={0.85} />
              </mesh>
              <mesh position={[0.2, 1.14, -0.15]} castShadow>
                <cylinderGeometry args={[0.1, 0.1, 0.24, 10]} />
                <meshStandardMaterial color="#D5F77A" roughness={0.75} />
              </mesh>
            </group>
          )}

          {building.category === 'Leisure' && (
            <group>
              <mesh position={[-0.25, 0.35, -0.2]} castShadow>
                <cylinderGeometry args={[0.06, 0.08, 0.55, 8]} />
                <meshStandardMaterial color="#8C7258" roughness={0.9} />
              </mesh>
              <mesh position={[-0.25, 0.72, -0.2]} castShadow>
                <sphereGeometry args={[0.36, 12, 12]} />
                <meshStandardMaterial color="#28784F" roughness={0.85} />
              </mesh>
              <mesh position={[0.24, 0.2, 0.18]} castShadow>
                <boxGeometry args={[0.45, 0.14, 0.22]} />
                <meshStandardMaterial color="#D5F77A" roughness={0.85} />
              </mesh>
            </group>
          )}

          {building.category === 'Health' && (
            <group>
              <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.86, 0.78, 0.82]} />
                <meshStandardMaterial color="#FFFFFF" roughness={0.82} />
              </mesh>
              <mesh position={[0, 0.94, 0]} castShadow>
                <boxGeometry args={[0.94, 0.14, 0.9]} />
                <meshStandardMaterial color="#28784F" roughness={0.8} />
              </mesh>
              <mesh position={[0, 0.55, 0.43]}>
                <boxGeometry args={[0.28, 0.1, 0.04]} />
                <meshStandardMaterial color="#28784F" />
              </mesh>
              <mesh position={[0, 0.55, 0.43]}>
                <boxGeometry args={[0.1, 0.28, 0.04]} />
                <meshStandardMaterial color="#28784F" />
              </mesh>
            </group>
          )}

          {building.category === 'Other' && (
            <group>
              <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.78, 0.7, 0.78]} />
                <meshStandardMaterial color="#F8F7F0" roughness={0.85} />
              </mesh>
              <mesh position={[0, 0.95, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                <coneGeometry args={[0.66, 0.4, 4]} />
                <meshStandardMaterial color="#D5F77A" roughness={0.82} />
              </mesh>
            </group>
          )}
        </RisingGroup>
      )}
    </group>
  );
}

function IslandDecorations({
  decorations,
  goalFountainUnlocked,
  reducedMotion,
}: {
  decorations: WorldDecorSpec[];
  goalFountainUnlocked: boolean;
  reducedMotion: boolean;
}) {
  const windmillRef = useRef<THREE.Group>(null);
  const treesUnlocked = decorations.find((d) => d.kind === 'trees')?.unlocked;
  const lampsUnlocked = decorations.find((d) => d.kind === 'lamps')?.unlocked;
  const parkUnlocked = decorations.find((d) => d.kind === 'park')?.unlocked;
  const windmillUnlocked = decorations.find((d) => d.kind === 'windmill')?.unlocked;

  useFrame((_, delta) => {
    if (windmillRef.current && !reducedMotion) {
      windmillRef.current.rotation.z += delta * 0.9;
    }
  });

  const treeSpots: Array<[number, number]> = [
    [-3.1, -0.6],
    [3.0, -0.2],
    [-0.2, 3.0],
    [1.6, -2.5],
  ];

  const lampSpots: Array<[number, number]> = [
    [-1.2, 0.7],
    [1.2, 0.7],
    [0.0, -1.2],
  ];

  return (
    <group>
      {treesUnlocked &&
        treeSpots.map(([tx, tz], i) => (
          <group key={i} position={[tx, 0, tz]}>
            <mesh position={[0, 0.25, 0]} castShadow>
              <cylinderGeometry args={[0.06, 0.08, 0.5, 8]} />
              <meshStandardMaterial color="#8C7258" roughness={0.9} />
            </mesh>
            <mesh position={[0, 0.65, 0]} castShadow>
              <coneGeometry args={[0.32, 0.65, 8]} />
              <meshStandardMaterial color={i % 2 === 0 ? '#28784F' : '#163D2B'} roughness={0.85} />
            </mesh>
          </group>
        ))}

      {lampsUnlocked &&
        lampSpots.map(([lx, lz], i) => (
          <group key={i} position={[lx, 0, lz]}>
            <mesh position={[0, 0.28, 0]} castShadow>
              <cylinderGeometry args={[0.03, 0.035, 0.56, 8]} />
              <meshStandardMaterial color="#19231E" roughness={0.7} />
            </mesh>
            <mesh position={[0, 0.58, 0]}>
              <sphereGeometry args={[0.08, 10, 10]} />
              <meshStandardMaterial color="#F5D578" emissive="#F5D578" emissiveIntensity={0.45} />
            </mesh>
          </group>
        ))}

      {parkUnlocked && (
        <mesh position={[0, 0.02, 0.7]} receiveShadow>
          <cylinderGeometry args={[0.75, 0.75, 0.04, 16]} />
          <meshStandardMaterial color="#E8EBE1" roughness={0.92} />
        </mesh>
      )}

      {windmillUnlocked && (
        <group position={[1.9, 0, 2.2]}>
          <mesh position={[0, 0.6, 0]} castShadow>
            <cylinderGeometry args={[0.18, 0.28, 1.2, 10]} />
            <meshStandardMaterial color="#FFFFFF" roughness={0.85} />
          </mesh>
          <group ref={windmillRef} position={[0, 1.05, 0.22]}>
            <mesh>
              <boxGeometry args={[0.85, 0.1, 0.04]} />
              <meshStandardMaterial color="#163D2B" />
            </mesh>
            <mesh>
              <boxGeometry args={[0.1, 0.85, 0.04]} />
              <meshStandardMaterial color="#163D2B" />
            </mesh>
          </group>
        </group>
      )}

      {goalFountainUnlocked && (
        <group position={[0.4, 0, 0.8]}>
          <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.44, 0.48, 0.2, 14]} />
            <meshStandardMaterial color="#F5D578" roughness={0.45} metalness={0.2} />
          </mesh>
          <mesh position={[0, 0.36, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.16, 0.34, 10]} />
            <meshStandardMaterial color="#F5D578" roughness={0.4} metalness={0.25} />
          </mesh>
          <mesh position={[0, 0.56, 0]}>
            <sphereGeometry args={[0.14, 12, 12]} />
            <meshStandardMaterial color="#D5F77A" roughness={0.35} />
          </mesh>
        </group>
      )}
    </group>
  );
}

export function WorldCanvas({
  buildings,
  decorations,
  goalFountainUnlocked,
  selectedCategory,
  reducedMotion,
  onSelectCategory,
}: {
  buildings: WorldBuildingSpec[];
  decorations: WorldDecorSpec[];
  goalFountainUnlocked: boolean;
  selectedCategory: Category | null;
  reducedMotion: boolean;
  onSelectCategory: (cat: Category) => void;
}) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      camera={{ position: [7.6, 6.2, 7.6], fov: 34 }}
      style={{ width: '100%', height: '100%' }}
    >
      <color attach="background" args={['#DDE8D3']} />
      <ambientLight intensity={0.85} />
      <hemisphereLight args={['#FFFDF7', '#89A681', 0.45]} />
      <directionalLight
        position={[7, 11, 6]}
        intensity={1.15}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={1}
        shadow-camera-far={25}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
      />

      {/* Floating Townscaper-style island */}
      <group position={[0, -0.3, 0]}>
        {/* Grass top */}
        <mesh position={[0, -0.15, 0]} receiveShadow castShadow>
          <cylinderGeometry args={[3.95, 3.85, 0.3, 18]} />
          <meshStandardMaterial color="#A9CB9E" roughness={0.9} />
        </mesh>
        {/* Warm soil underside */}
        <mesh position={[0, -0.58, 0]} castShadow>
          <cylinderGeometry args={[3.8, 2.2, 0.62, 18]} />
          <meshStandardMaterial color="#9E8266" roughness={0.95} />
        </mesh>
        {/* Ring road */}
        <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <ringGeometry args={[1.45, 1.95, 28]} />
          <meshStandardMaterial color="#F0EDE2" roughness={0.95} />
        </mesh>

        {buildings.map((b, idx) => (
          <CategoryBuilding
            key={b.id}
            building={b}
            position={SLOT_COORDS[idx]}
            isSelected={selectedCategory === b.category}
            reducedMotion={reducedMotion}
            onSelect={onSelectCategory}
          />
        ))}

        <IslandDecorations
          decorations={decorations}
          goalFountainUnlocked={goalFountainUnlocked}
          reducedMotion={reducedMotion}
        />
      </group>

      <OrbitControls
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        minDistance={6.5}
        maxDistance={13.5}
        minPolarAngle={0.45}
        maxPolarAngle={1.18}
      />
    </Canvas>
  );
}
