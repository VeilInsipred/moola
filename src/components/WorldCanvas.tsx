import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useRef, useState } from 'react';
import * as THREE from 'three';
import type { Category } from '../domain/types';
import type { WorldBuildingSpec, WorldDecorSpec } from '../domain/world';

/**
 * 8 city-block lot coordinates aligned onto the orthogonal asphalt road grid.
 * Inner 2x2 block + outer avenue lots, inspired by the low-poly isometric city reference.
 */
const LOT_POSITIONS: Array<[number, number, number]> = [
  [-2.25, 0, -2.25], // Food: Café & Patio
  [0.0, 0, -2.25],   // Transport: Yellow Canopy Transit Hub
  [2.25, 0, -2.25],  // Shopping: Multi-story Corner Shop
  [2.25, 0, 0.0],    // Education: Library & Courtyard
  [0.0, 0, 0.0],     // Bills: Modern Civic Tower
  [2.25, 0, 2.25],   // Leisure: Sports Pitch & Park
  [-2.25, 0, 0.0],   // Health: Cylindrical Clinic with Rooftop Cross/H
  [-2.25, 0, 2.25],  // Other: Suburban Pitched-Roof Houses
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
      progress.current = THREE.MathUtils.lerp(progress.current, target, Math.min(1, delta * 7));
    }
    const s = Math.max(0.001, progress.current);
    ref.current.scale.set(1, s, 1);
    ref.current.position.y = (1 - progress.current) * -0.15;
  });

  return <group ref={ref}>{children}</group>;
}

/** Simple facade window band helper to avoid high draw calls */
function WindowBand({
  position,
  size,
  color = '#8BD3E6',
}: {
  position: [number, number, number];
  size: [number, number, number];
  color?: string;
}) {
  return (
    <mesh position={position}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.35} metalness={0.1} flatShading />
    </mesh>
  );
}

function CityLotBuilding({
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
      {/* Sidewalk & lot concrete pad */}
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <boxGeometry args={[1.68, 0.08, 1.68]} />
        <meshStandardMaterial
          color={isSelected ? '#D5F77A' : hovered ? '#E8ECE3' : '#D5D9D2'}
          roughness={0.92}
          flatShading
        />
      </mesh>

      {/* Grassy inner lot border for unbuilt or residential lots */}
      <mesh position={[0, 0.085, 0]} receiveShadow>
        <boxGeometry args={[1.44, 0.02, 1.44]} />
        <meshStandardMaterial
          color={building.unlocked ? '#94C465' : '#85B559'}
          roughness={0.92}
          flatShading
        />
      </mesh>

      {!building.unlocked && (
        /* Quiet dotted/flat buildable foundation marker */
        <mesh position={[0, 0.11, 0]}>
          <boxGeometry args={[0.92, 0.03, 0.92]} />
          <meshStandardMaterial color="#B5C7AA" roughness={0.95} flatShading />
        </mesh>
      )}

      {building.unlocked && (
        <RisingGroup unlocked={building.unlocked} reducedMotion={reducedMotion}>
          {/* FOOD: Cozy Corner Bistro & Patio */}
          {building.category === 'Food' && (
            <group position={[0, 0.09, 0]}>
              {/* Main warm cream building */}
              <mesh position={[-0.15, 0.36, -0.15]} castShadow receiveShadow>
                <boxGeometry args={[0.95, 0.72, 0.88]} />
                <meshStandardMaterial color="#F7EFE1" roughness={0.85} flatShading />
              </mesh>
              {/* Terracotta roof & trim */}
              <mesh position={[-0.15, 0.76, -0.15]} castShadow>
                <boxGeometry args={[1.04, 0.12, 0.96]} />
                <meshStandardMaterial color="#D96452" roughness={0.8} flatShading />
              </mesh>
              {/* Front awning */}
              <mesh position={[-0.15, 0.36, 0.36]} rotation={[0.25, 0, 0]} castShadow>
                <boxGeometry args={[0.82, 0.07, 0.28]} />
                <meshStandardMaterial color="#F5D578" roughness={0.8} flatShading />
              </mesh>
              <WindowBand position={[-0.15, 0.52, 0.3]} size={[0.68, 0.18, 0.03]} />
              {/* Patio umbrellas */}
              <mesh position={[0.45, 0.22, 0.35]} castShadow>
                <cylinderGeometry args={[0.02, 0.02, 0.32, 6]} />
                <meshStandardMaterial color="#4A524C" />
              </mesh>
              <mesh position={[0.45, 0.39, 0.35]} castShadow>
                <coneGeometry args={[0.22, 0.12, 6]} />
                <meshStandardMaterial color="#D96452" flatShading />
              </mesh>
            </group>
          )}

          {/* TRANSPORT: Yellow Canopy Station & Parked Bus (inspired by reference top-left) */}
          {building.category === 'Transport' && (
            <group position={[0, 0.09, 0]}>
              <mesh position={[0, 0.01, 0]} receiveShadow>
                <boxGeometry args={[1.38, 0.02, 1.38]} />
                <meshStandardMaterial color="#5E6368" roughness={0.95} flatShading />
              </mesh>
              {/* Yellow station canopy */}
              <mesh position={[-0.22, 0.56, -0.2]} castShadow>
                <boxGeometry args={[0.82, 0.1, 0.72]} />
                <meshStandardMaterial color="#F6D54A" roughness={0.75} flatShading />
              </mesh>
              {[
                [-0.52, -0.45],
                [0.08, -0.45],
                [-0.52, 0.05],
                [0.08, 0.05],
              ].map(([px, pz], i) => (
                <mesh key={i} position={[px, 0.28, pz]} castShadow>
                  <cylinderGeometry args={[0.03, 0.03, 0.54, 6]} />
                  <meshStandardMaterial color="#E6EAEF" />
                </mesh>
              ))}
              {/* Small kiosk */}
              <mesh position={[0.42, 0.24, -0.35]} castShadow>
                <boxGeometry args={[0.42, 0.46, 0.46]} />
                <meshStandardMaterial color="#FFFFFF" flatShading />
              </mesh>
              <mesh position={[0.42, 0.5, -0.35]} castShadow>
                <boxGeometry args={[0.48, 0.08, 0.52]} />
                <meshStandardMaterial color="#163D2B" flatShading />
              </mesh>
              {/* Mini yellow transit bus */}
              <mesh position={[0.15, 0.14, 0.4]} castShadow>
                <boxGeometry args={[0.56, 0.24, 0.24]} />
                <meshStandardMaterial color="#F5B841" flatShading />
              </mesh>
            </group>
          )}

          {/* SHOPPING: Multi-story Pastel Retail Block */}
          {building.category === 'Shopping' && (
            <group position={[0, 0.09, 0]}>
              <mesh position={[-0.2, 0.55, -0.1]} castShadow receiveShadow>
                <boxGeometry args={[0.76, 1.1, 0.88]} />
                <meshStandardMaterial color="#F2B863" roughness={0.85} flatShading />
              </mesh>
              <mesh position={[0.35, 0.38, 0.1]} castShadow receiveShadow>
                <boxGeometry args={[0.54, 0.76, 0.82]} />
                <meshStandardMaterial color="#E87A70" roughness={0.85} flatShading />
              </mesh>
              {/* Window floors */}
              <WindowBand position={[-0.2, 0.86, 0.35]} size={[0.58, 0.16, 0.03]} color="#D6F0F7" />
              <WindowBand position={[-0.2, 0.56, 0.35]} size={[0.58, 0.16, 0.03]} color="#D6F0F7" />
              <WindowBand position={[0.35, 0.55, 0.52]} size={[0.38, 0.14, 0.03]} color="#D6F0F7" />
              {/* Storefront canopy */}
              <mesh position={[-0.2, 0.28, 0.42]} castShadow>
                <boxGeometry args={[0.72, 0.07, 0.22]} />
                <meshStandardMaterial color="#FFFFFF" flatShading />
              </mesh>
            </group>
          )}

          {/* EDUCATION: Library Hall & Courtyard */}
          {building.category === 'Education' && (
            <group position={[0, 0.09, 0]}>
              <mesh position={[0, 0.46, -0.18]} castShadow receiveShadow>
                <boxGeometry args={[1.18, 0.92, 0.74]} />
                <meshStandardMaterial color="#F4ECD8" roughness={0.85} flatShading />
              </mesh>
              <mesh position={[0, 1.08, -0.18]} rotation={[0, Math.PI / 4, 0]} castShadow>
                <coneGeometry args={[0.92, 0.42, 4]} />
                <meshStandardMaterial color="#163D2B" roughness={0.8} flatShading />
              </mesh>
              <WindowBand position={[0, 0.62, 0.2]} size={[0.9, 0.2, 0.03]} color="#5C8BA0" />
              <WindowBand position={[0, 0.3, 0.2]} size={[0.9, 0.18, 0.03]} color="#5C8BA0" />
              {/* Courtyard hedge */}
              <mesh position={[0, 0.1, 0.46]} castShadow>
                <boxGeometry args={[0.9, 0.16, 0.18]} />
                <meshStandardMaterial color="#28784F" flatShading />
              </mesh>
            </group>
          )}

          {/* BILLS: Tall Modern Cyan-Glass Civic Tower (centerpiece like reference) */}
          {building.category === 'Bills' && (
            <group position={[0, 0.09, 0]}>
              {/* Main sleek tower */}
              <mesh position={[0.18, 0.92, -0.12]} castShadow receiveShadow>
                <boxGeometry args={[0.68, 1.84, 0.68]} />
                <meshStandardMaterial color="#4BB8E0" roughness={0.35} metalness={0.12} flatShading />
              </mesh>
              {/* Rooftop penthouse & spire */}
              <mesh position={[0.18, 1.92, -0.12]} castShadow>
                <boxGeometry args={[0.42, 0.18, 0.42]} />
                <meshStandardMaterial color="#E5ECEF" flatShading />
              </mesh>
              <mesh position={[0.18, 2.22, -0.12]}>
                <cylinderGeometry args={[0.02, 0.035, 0.45, 6]} />
                <meshStandardMaterial color="#163D2B" />
              </mesh>
              {/* Horizontal floor bands */}
              {[0.38, 0.72, 1.06, 1.4, 1.68].map((hy, idx) => (
                <mesh key={idx} position={[0.18, hy, -0.12]}>
                  <boxGeometry args={[0.71, 0.05, 0.71]} />
                  <meshStandardMaterial color="#E8F0F2" flatShading />
                </mesh>
              ))}
              {/* Companion low-rise annex */}
              <mesh position={[-0.36, 0.42, 0.25]} castShadow receiveShadow>
                <boxGeometry args={[0.48, 0.84, 0.56]} />
                <meshStandardMaterial color="#F2EFE4" flatShading />
              </mesh>
            </group>
          )}

          {/* LEISURE: Sports Pitch & Bleachers (directly inspired by reference right side) */}
          {building.category === 'Leisure' && (
            <group position={[0, 0.09, 0]}>
              {/* Turf pitch */}
              <mesh position={[0.08, 0.02, 0.05]} receiveShadow>
                <boxGeometry args={[1.18, 0.04, 0.94]} />
                <meshStandardMaterial color="#58A63D" roughness={0.9} flatShading />
              </mesh>
              {/* Crisp white field border & center circle */}
              <mesh position={[0.08, 0.045, 0.05]}>
                <boxGeometry args={[1.08, 0.01, 0.82]} />
                <meshStandardMaterial color="#FFFFFF" wireframe />
              </mesh>
              <mesh position={[0.08, 0.045, 0.05]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.14, 0.17, 16]} />
                <meshStandardMaterial color="#FFFFFF" />
              </mesh>
              {/* Yellow/Orange Bleacher stands */}
              <mesh position={[-0.12, 0.14, -0.52]} castShadow>
                <boxGeometry args={[0.92, 0.22, 0.22]} />
                <meshStandardMaterial color="#F29F3D" flatShading />
              </mesh>
              <mesh position={[-0.12, 0.24, -0.58]} castShadow>
                <boxGeometry args={[0.92, 0.16, 0.12]} />
                <meshStandardMaterial color="#F6D54A" flatShading />
              </mesh>
            </group>
          )}

          {/* HEALTH: Cylindrical Hospital Tower with 'H' / Cross Rooftop (reference centerpiece) */}
          {building.category === 'Health' && (
            <group position={[0, 0.09, 0]}>
              <mesh position={[0, 0.68, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.48, 0.48, 1.36, 14]} />
                <meshStandardMaterial color="#5EC2DF" roughness={0.4} metalness={0.1} flatShading />
              </mesh>
              {[0.28, 0.56, 0.84, 1.12].map((hy, i) => (
                <mesh key={i} position={[0, hy, 0]}>
                  <cylinderGeometry args={[0.505, 0.505, 0.08, 14]} />
                  <meshStandardMaterial color="#F7F9FA" flatShading />
                </mesh>
              ))}
              {/* Helipad roof ring + cross */}
              <mesh position={[0, 1.37, 0]}>
                <cylinderGeometry args={[0.44, 0.44, 0.03, 14]} />
                <meshStandardMaterial color="#3B9AB8" flatShading />
              </mesh>
              <mesh position={[0, 1.39, 0]}>
                <boxGeometry args={[0.36, 0.02, 0.1]} />
                <meshStandardMaterial color="#FFFFFF" />
              </mesh>
              <mesh position={[0, 1.39, 0]}>
                <boxGeometry args={[0.1, 0.02, 0.36]} />
                <meshStandardMaterial color="#FFFFFF" />
              </mesh>
            </group>
          )}

          {/* OTHER: Suburban Houses with Pitched Roofs (reference bottom-left) */}
          {building.category === 'Other' && (
            <group position={[0, 0.09, 0]}>
              {/* House 1 */}
              <mesh position={[-0.28, 0.24, -0.22]} castShadow receiveShadow>
                <boxGeometry args={[0.52, 0.44, 0.52]} />
                <meshStandardMaterial color="#FFFFFF" flatShading />
              </mesh>
              <mesh position={[-0.28, 0.58, -0.22]} rotation={[0, Math.PI / 4, 0]} castShadow>
                <coneGeometry args={[0.42, 0.32, 4]} />
                <meshStandardMaterial color="#E05A47" flatShading />
              </mesh>
              {/* House 2 */}
              <mesh position={[0.32, 0.22, 0.24]} castShadow receiveShadow>
                <boxGeometry args={[0.48, 0.4, 0.48]} />
                <meshStandardMaterial color="#F8F7F0" flatShading />
              </mesh>
              <mesh position={[0.32, 0.54, 0.24]} rotation={[0, Math.PI / 4, 0]} castShadow>
                <coneGeometry args={[0.39, 0.3, 4]} />
                <meshStandardMaterial color="#D5F77A" flatShading />
              </mesh>
            </group>
          )}
        </RisingGroup>
      )}
    </group>
  );
}

function LowPolyTree({ position, variant = 0 }: { position: [number, number, number]; variant?: number }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.14, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.055, 0.28, 6]} />
        <meshStandardMaterial color="#7C5C42" flatShading />
      </mesh>
      {variant % 2 === 0 ? (
        <mesh position={[0, 0.38, 0]} castShadow>
          <dodecahedronGeometry args={[0.2, 0]} />
          <meshStandardMaterial color="#67A83B" flatShading />
        </mesh>
      ) : (
        <mesh position={[0, 0.42, 0]} castShadow>
          <coneGeometry args={[0.2, 0.42, 6]} />
          <meshStandardMaterial color="#4D8E36" flatShading />
        </mesh>
      )}
    </group>
  );
}

function CityDecorations({
  decorations,
  goalFountainUnlocked,
  reducedMotion,
}: {
  decorations: WorldDecorSpec[];
  goalFountainUnlocked: boolean;
  reducedMotion: boolean;
}) {
  const towerRef = useRef<THREE.Group>(null);
  const treesUnlocked = decorations.find((d) => d.kind === 'trees')?.unlocked;
  const lampsUnlocked = decorations.find((d) => d.kind === 'lamps')?.unlocked;
  const parkUnlocked = decorations.find((d) => d.kind === 'park')?.unlocked;
  const windmillUnlocked = decorations.find((d) => d.kind === 'windmill')?.unlocked;

  useFrame(({ clock }) => {
    if (towerRef.current && !reducedMotion) {
      towerRef.current.rotation.y = clock.getElapsedTime() * 0.6;
    }
  });

  const treeCoords: Array<[number, number]> = [
    [-3.4, -3.2],
    [-3.4, -1.1],
    [-3.4, 1.2],
    [-3.4, 3.2],
    [-1.1, -3.4],
    [1.1, -3.4],
    [3.4, -3.2],
    [3.4, 1.1],
  ];

  const lampCoords: Array<[number, number]> = [
    [-1.15, -1.15],
    [1.15, -1.15],
    [-1.15, 1.15],
    [1.15, 1.15],
  ];

  return (
    <group>
      {treesUnlocked &&
        treeCoords.map(([x, z], i) => (
          <LowPolyTree key={i} position={[x, 0, z]} variant={i} />
        ))}

      {lampsUnlocked &&
        lampCoords.map(([lx, lz], i) => (
          <group key={i} position={[lx, 0.05, lz]}>
            <mesh position={[0, 0.22, 0]}>
              <cylinderGeometry args={[0.02, 0.025, 0.44, 6]} />
              <meshStandardMaterial color="#343A40" />
            </mesh>
            <mesh position={[0, 0.46, 0]}>
              <sphereGeometry args={[0.06, 8, 8]} />
              <meshStandardMaterial color="#F6D54A" emissive="#F6D54A" emissiveIntensity={0.5} />
            </mesh>
          </group>
        ))}

      {/* Cars & beachfront umbrellas on park milestone */}
      {parkUnlocked && (
        <group>
          {/* Mini red & yellow cars on avenues */}
          <mesh position={[-1.12, 0.1, -0.35]} castShadow>
            <boxGeometry args={[0.16, 0.1, 0.28]} />
            <meshStandardMaterial color="#E05A47" flatShading />
          </mesh>
          <mesh position={[0.45, 0.1, 1.12]} castShadow>
            <boxGeometry args={[0.28, 0.1, 0.16]} />
            <meshStandardMaterial color="#F6D54A" flatShading />
          </mesh>
          <mesh position={[1.12, 0.1, -0.9]} castShadow>
            <boxGeometry args={[0.16, 0.1, 0.28]} />
            <meshStandardMaterial color="#4BB8E0" flatShading />
          </mesh>
          {/* Beach umbrellas on sandy front strip */}
          {[-1.5, 0.0, 1.5].map((ux, idx) => (
            <group key={idx} position={[ux, 0.02, 3.65]}>
              <mesh position={[0, 0.1, 0]}>
                <cylinderGeometry args={[0.015, 0.015, 0.2, 6]} />
                <meshStandardMaterial color="#FFFFFF" />
              </mesh>
              <mesh position={[0, 0.22, 0]}>
                <coneGeometry args={[0.16, 0.09, 6]} />
                <meshStandardMaterial color={idx === 1 ? '#F6D54A' : '#E05A47'} flatShading />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* Corner Hill & Beacon Tower (top-left hill in reference) */}
      {windmillUnlocked && (
        <group position={[-3.35, 0, -3.35]}>
          <mesh position={[0, 0.25, 0]} castShadow>
            <coneGeometry args={[0.65, 0.55, 6]} />
            <meshStandardMaterial color="#7CB342" flatShading />
          </mesh>
          <group ref={towerRef} position={[0, 0.55, 0]}>
            <mesh position={[0, 0.22, 0]} castShadow>
              <cylinderGeometry args={[0.04, 0.12, 0.45, 5]} />
              <meshStandardMaterial color="#D96452" flatShading />
            </mesh>
            <mesh position={[0, 0.48, 0]}>
              <octahedronGeometry args={[0.08, 0]} />
              <meshStandardMaterial color="#F6D54A" emissive="#F6D54A" emissiveIntensity={0.4} />
            </mesh>
          </group>
        </group>
      )}

      {/* Self-reported Savings Goal Landmark: Golden Fountain Plaza */}
      {goalFountainUnlocked && (
        <group position={[0, 0.08, 2.25]}>
          <mesh position={[0, 0.02, 0]} receiveShadow>
            <boxGeometry args={[1.55, 0.04, 1.55]} />
            <meshStandardMaterial color="#EFECE3" flatShading />
          </mesh>
          <mesh position={[0, 0.14, 0]} castShadow>
            <cylinderGeometry args={[0.42, 0.46, 0.2, 12]} />
            <meshStandardMaterial color="#F5D578" roughness={0.4} metalness={0.2} flatShading />
          </mesh>
          <mesh position={[0, 0.38, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.16, 0.32, 10]} />
            <meshStandardMaterial color="#F5D578" roughness={0.35} metalness={0.25} flatShading />
          </mesh>
          <mesh position={[0, 0.58, 0]}>
            <octahedronGeometry args={[0.16, 0]} />
            <meshStandardMaterial color="#4BB8E0" roughness={0.25} flatShading />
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
      camera={{ position: [9.5, 8.2, 9.5], fov: 32 }}
      style={{ width: '100%', height: '100%' }}
    >
      <color attach="background" args={['#DDE8D3']} />
      <ambientLight intensity={0.82} />
      <hemisphereLight args={['#FFFDF5', '#7CA655', 0.45]} />
      <directionalLight
        position={[9, 13, 7]}
        intensity={1.25}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={1}
        shadow-camera-far={28}
        shadow-camera-left={-6.5}
        shadow-camera-right={6.5}
        shadow-camera-top={6.5}
        shadow-camera-bottom={-6.5}
      />

      <group position={[0, -0.25, 0]}>
        {/* Sunny green terrain base */}
        <mesh position={[0, -0.14, 0]} receiveShadow>
          <boxGeometry args={[7.8, 0.28, 7.8]} />
          <meshStandardMaterial color="#8BC34A" roughness={0.92} flatShading />
        </mesh>
        {/* Warm earth slab underside */}
        <mesh position={[0, -0.42, 0]}>
          <boxGeometry args={[7.76, 0.28, 7.76]} />
          <meshStandardMaterial color="#8D6E63" roughness={0.95} flatShading />
        </mesh>

        {/* Sandy beachfront & turquoise coastal strip along front edge (+Z) */}
        <mesh position={[0, -0.02, 3.65]} receiveShadow>
          <boxGeometry args={[7.8, 0.08, 0.72]} />
          <meshStandardMaterial color="#F3D69B" roughness={0.92} flatShading />
        </mesh>
        <mesh position={[0, -0.08, 4.35]}>
          <boxGeometry args={[7.8, 0.14, 0.85]} />
          <meshStandardMaterial color="#27B5D8" roughness={0.45} flatShading />
        </mesh>

        {/* Orthogonal Asphalt Road Grid (2 vertical + 2 horizontal avenues) */}
        {[-1.125, 1.125].map((xPos, idx) => (
          <mesh key={`v-road-${idx}`} position={[xPos, 0.012, -0.18]} receiveShadow>
            <boxGeometry args={[0.56, 0.02, 6.7]} />
            <meshStandardMaterial color="#53585D" roughness={0.95} flatShading />
          </mesh>
        ))}
        {[-1.125, 1.125].map((zPos, idx) => (
          <mesh key={`h-road-${idx}`} position={[0, 0.013, zPos]} receiveShadow>
            <boxGeometry args={[7.2, 0.02, 0.56]} />
            <meshStandardMaterial color="#53585D" roughness={0.95} flatShading />
          </mesh>
        ))}

        {/* 8 Interactive Category City Lots */}
        {buildings.map((b, idx) => (
          <CityLotBuilding
            key={b.id}
            building={b}
            position={LOT_POSITIONS[idx]}
            isSelected={selectedCategory === b.category}
            reducedMotion={reducedMotion}
            onSelect={onSelectCategory}
          />
        ))}

        <CityDecorations
          decorations={decorations}
          goalFountainUnlocked={goalFountainUnlocked}
          reducedMotion={reducedMotion}
        />
      </group>

      <OrbitControls
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        minDistance={7.5}
        maxDistance={15.5}
        minPolarAngle={0.42}
        maxPolarAngle={1.15}
      />
    </Canvas>
  );
}
