import React, { useEffect, useRef, useMemo } from 'react';
import * as THREE from 'three';
import { generateGeometry } from '../utils/geometryFactory';
import { ShapeType } from '../types';

interface ParticleSystemProps {
  shape: ShapeType;
  color: string;
  handTension: number;
  isDetected: boolean;
}

// --- SHADERS ---

const vertexShader = `
uniform float uTime;
uniform float uTension; // 0.0 (Open/Chaos) to 1.0 (Fist/Ordered)
uniform float uExplosion;
uniform float uExpansion; // Derived from hand state
uniform float uAcceleration;
attribute vec3 targetPos;
attribute vec3 randomness;
attribute float pScale;
attribute float trailIdx;

varying float vTrailIdx;

// Simplex noise function (simplified)
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
  const vec2  C = vec2(1.0/6.0, 1.0/3.0) ;
  const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);

  // First corner
  vec3 i  = floor(v + dot(v, C.yyy) );
  vec3 x0 = v - i + dot(i, C.xxx) ;

  // Other corners
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min( g.xyz, l.zxy );
  vec3 i2 = max( g.xyz, l.zxy );
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy; // 2.0*C.x = 1/3 = C.y
  vec3 x3 = x0 - D.yyy;      // -1.0+3.0*C.x = -0.5 = -D.y

  // Permutations
  i = mod289(i);
  vec4 p = permute( permute( permute(
             i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
           + i.y + vec4(0.0, i1.y, i2.y, 1.0 ))
           + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));

  // Gradients: 7x7 points over a square, mapped onto an octahedron.
  // The ring size 17*17 = 289 is close to a multiple of 49 (49*6 = 294)
  float n_ = 0.142857142857; // 1.0/7.0
  vec3  ns = n_ * D.wyz - D.xzx;

  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);  //  mod(p,7*7)

  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_ );    // mod(j,N)

  vec4 x = x_ *ns.x + ns.yyyy;
  vec4 y = y_ *ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);

  vec4 b0 = vec4( x.xy, y.xy );
  vec4 b1 = vec4( x.zw, y.zw );

  //vec4 s0 = vec4(lessThan(b0,0.0))*2.0 - 1.0;
  //vec4 s1 = vec4(lessThan(b1,0.0))*2.0 - 1.0;
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));

  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;

  vec3 p0 = vec3(a0.xy,h.x);
  vec3 p1 = vec3(a0.zw,h.y);
  vec3 p2 = vec3(a1.xy,h.z);
  vec3 p3 = vec3(a1.zw,h.w);

  //Normalise gradients
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;

  // Mix final noise value
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot( m*m, vec4( dot(p0,x0), dot(p1,x1),
                                dot(p2,x2), dot(p3,x3) ) );
}

void main() {
  // Trail Lag: The further back in the trail (trailIdx), the more delayed/chaotic
  float tLag = uTime - (trailIdx * 0.05); 
  
  // Base Noise
  vec3 noiseVec = vec3(
    snoise(vec3(targetPos.x * 0.5, tLag * 0.5, randomness.x)),
    snoise(vec3(targetPos.y * 0.5, tLag * 0.5, randomness.y)),
    snoise(vec3(targetPos.z * 0.5, tLag * 0.5, randomness.z))
  );

  // Interaction Logic
  // uTension 1.0 (Fist) -> Low Expansion, Tight Form
  // uTension 0.0 (Open) -> High Expansion, Chaos
  
  // Actually, let's follow the prompt: 
  // Open (Low Tension) -> Visual Tension High (Expansion)
  // Fist (High Tension) -> Visual Tension Low (Contraction)
  
  float expansionFactor = 1.0 - uTension; // 1.0 when Open, 0.0 when Fist
  
  // When expanded, we push particles out along their normal vector (pos -> center) + noise
  // We use uAcceleration to scale the turbulence magnitude
  vec3 expandedPos = targetPos + (normalize(targetPos) * 3.0 * expansionFactor) + (noiseVec * 2.0 * expansionFactor * uAcceleration);
  
  // Explosion effect (Clap)
  expandedPos += normalize(targetPos) * uExplosion * 10.0;

  // Final mix
  vec3 finalPos = mix(targetPos, expandedPos, 0.8); // Always keep a bit of flow
  
  // Breathing effect (scale amplitude by acceleration)
  finalPos += normalize(finalPos) * sin(uTime * 2.0) * 0.1 * uAcceleration;
  
  // Trail lag visual offset
  if (trailIdx > 0.0) {
     finalPos -= (normalize(finalPos) * trailIdx * 0.1 * expansionFactor);
  }

  vec4 mvPosition = modelViewMatrix * vec4(finalPos, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  // Point size based on depth and scale
  gl_PointSize = (20.0 * pScale * (1.0 - trailIdx * 0.15)) * (1.0 / -mvPosition.z);
  
  // Pass trailIdx to Fragment Shader
  vTrailIdx = trailIdx;
}
`;

const fragmentShader = `
uniform vec3 uColor;
varying float vTrailIdx;

void main() {
  // Circular particle
  vec2 coord = gl_PointCoord - vec2(0.5);
  float r = length(coord) * 2.0;
  if (r > 1.0) discard;

  // Soft glow
  float glow = 1.0 - r;
  glow = pow(glow, 2.0); // Sharpen center

  // Calculate fade based on trail index in Fragment Shader
  // Make older segments fade out faster using a cubic falloff
  // trailIdx ranges roughly 0 to 4
  float trailFactor = clamp(1.0 - (vTrailIdx * 0.2), 0.0, 1.0);
  float alpha = pow(trailFactor, 3.0);

  gl_FragColor = vec4(uColor, glow * alpha);
}
`;

const ParticleSystem: React.FC<ParticleSystemProps> = ({ shape, color, handTension, isDetected }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const materialRef = useRef<THREE.ShaderMaterial | null>(null);
  const geometryRef = useRef<THREE.BufferGeometry | null>(null);
  const pointsRef = useRef<THREE.Points | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  // State for clap detection
  const prevTensionRef = useRef(0);
  const explosionValRef = useRef(0);

  const PARTICLE_COUNT = 4000; // Base count * 5 trails = 20k vertices

  // Setup Three.js
  useEffect(() => {
    if (!containerRef.current) return;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 8;
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    containerRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const handleResize = () => {
      if (cameraRef.current && rendererRef.current) {
        cameraRef.current.aspect = window.innerWidth / window.innerHeight;
        cameraRef.current.updateProjectionMatrix();
        rendererRef.current.setSize(window.innerWidth, window.innerHeight);
      }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (rendererRef.current && containerRef.current) {
        containerRef.current.removeChild(rendererRef.current.domElement);
        rendererRef.current.dispose();
      }
    };
  }, []);

  // Update Geometry/Shape
  useEffect(() => {
    if (!sceneRef.current) return;

    // cleanup old
    if (pointsRef.current) {
      sceneRef.current.remove(pointsRef.current);
      geometryRef.current?.dispose();
    }

    const { positions, targetPositions, randomness, pScale, trailIdx } = generateGeometry(shape, PARTICLE_COUNT);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('targetPos', new THREE.BufferAttribute(targetPositions, 3));
    geometry.setAttribute('randomness', new THREE.BufferAttribute(randomness, 3));
    geometry.setAttribute('pScale', new THREE.BufferAttribute(pScale, 1));
    geometry.setAttribute('trailIdx', new THREE.BufferAttribute(trailIdx, 1));

    geometryRef.current = geometry;

    // Material (Create once or update)
    if (!materialRef.current) {
      materialRef.current = new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color(color) },
          uTension: { value: 0 },
          uExplosion: { value: 0 },
          uAcceleration: { value: 1.0 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
    } else {
      materialRef.current.uniforms.uColor.value = new THREE.Color(color);
    }

    const points = new THREE.Points(geometry, materialRef.current);
    pointsRef.current = points;
    sceneRef.current.add(points);

  }, [shape, color]);

  // Animation Loop
  useEffect(() => {
    const animate = (time: number) => {
      if (materialRef.current) {
        materialRef.current.uniforms.uTime.value = time * 0.001;

        // Smooth tension transition
        const currentT = materialRef.current.uniforms.uTension.value;
        const targetT = isDetected ? handTension : 0.5; // Default to half if not detected
        const nextT = THREE.MathUtils.lerp(currentT, targetT, 0.1);
        materialRef.current.uniforms.uTension.value = nextT;

        // Calculate Acceleration based on tension
        // Open Hand (Tension 0) -> Higher Acceleration (More Chaos/Movement)
        // Fist (Tension 1) -> Lower Acceleration (Calm/Static)
        const accel = THREE.MathUtils.mapLinear(nextT, 0, 1, 2.0, 0.5);
        materialRef.current.uniforms.uAcceleration.value = accel;

        // Clap Detection Logic
        // "spikes from < 0.35 to > 0.8"
        if (isDetected) {
            if (prevTensionRef.current < 0.35 && handTension > 0.8) {
                explosionValRef.current = 1.0;
            }
        }
        prevTensionRef.current = handTension;

        // Decay explosion
        explosionValRef.current = THREE.MathUtils.lerp(explosionValRef.current, 0, 0.05);
        materialRef.current.uniforms.uExplosion.value = explosionValRef.current;
      }

      // Rotate whole system slowly
      if (pointsRef.current) {
        pointsRef.current.rotation.y = time * 0.0001;
      }

      if (rendererRef.current && sceneRef.current && cameraRef.current) {
        rendererRef.current.render(sceneRef.current, cameraRef.current);
      }
      animationFrameRef.current = requestAnimationFrame(animate);
    };

    animationFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [handTension, isDetected]);


  return <div ref={containerRef} className="absolute inset-0 z-0 bg-gradient-to-b from-gray-900 to-black" />;
};

export default ParticleSystem;