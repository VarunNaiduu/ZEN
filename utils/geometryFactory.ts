import { ShapeType } from '../types';

// Constants
const TRAIL_LENGTH = 5;

// Helper to get random point in sphere
const randomInSphere = (radius: number) => {
  const u = Math.random();
  const v = Math.random();
  const theta = 2 * Math.PI * u;
  const phi = Math.acos(2 * v - 1);
  const r = Math.cbrt(Math.random()) * radius;
  return {
    x: r * Math.sin(phi) * Math.cos(theta),
    y: r * Math.sin(phi) * Math.sin(theta),
    z: r * Math.cos(phi)
  };
};

export const generateGeometry = (type: ShapeType, baseCount: number): {
  positions: Float32Array;
  targetPositions: Float32Array;
  randomness: Float32Array;
  pScale: Float32Array;
  trailIdx: Float32Array;
} => {
  const totalVertices = baseCount * TRAIL_LENGTH;
  
  const positions = new Float32Array(totalVertices * 3);
  const targetPositions = new Float32Array(totalVertices * 3);
  const randomness = new Float32Array(totalVertices * 3);
  const pScale = new Float32Array(totalVertices);
  const trailIdx = new Float32Array(totalVertices);

  for (let i = 0; i < baseCount; i++) {
    // Generate target position based on shape
    let tx = 0, ty = 0, tz = 0;

    switch (type) {
      case ShapeType.SPHERE: {
        const p = randomInSphere(3.0);
        tx = p.x; ty = p.y; tz = p.z;
        break;
      }
      case ShapeType.HEART: {
        // Parametric Heart
        // x = 16sin^3(t)
        // y = 13cos(t) - 5cos(2t) - 2cos(3t) - cos(4t)
        // z varies for volume
        const t = Math.random() * Math.PI * 2;
        const r = Math.random(); // volume factor
        // Scale down fitting
        const s = 0.15; 
        tx = s * 16 * Math.pow(Math.sin(t), 3);
        ty = s * (13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t));
        // Add thickness
        tz = (Math.random() - 0.5) * 2.0 * Math.sqrt(Math.abs(tx)); 
        // Normalize position slightly to center heart
        ty += 0.5; 
        break;
      }
      case ShapeType.FLOWER: {
        // Phyllotaxis
        const spacing = 0.15;
        const theta = i * 2.39996; // Golden angle in radians
        const r = spacing * Math.sqrt(i);
        tx = r * Math.cos(theta);
        ty = r * Math.sin(theta);
        tz = (Math.random() - 0.5) * 1.5; // Slight depth
        // Center it roughly
        tx -= 0;
        ty -= 0;
        break;
      }
      case ShapeType.SATURN: {
        // 70% Planet, 30% Rings
        if (Math.random() > 0.3) {
          // Planet
          const p = randomInSphere(1.5);
          tx = p.x; ty = p.y; tz = p.z;
        } else {
          // Rings
          const innerR = 2.0;
          const outerR = 4.0;
          const angle = Math.random() * Math.PI * 2;
          const dist = innerR + Math.random() * (outerR - innerR);
          tx = Math.cos(angle) * dist;
          tz = Math.sin(angle) * dist; // flat on XZ plane
          ty = (Math.random() - 0.5) * 0.1; // thin
          // Tilt the ring
          const tilt = 0.4;
          const tempY = ty * Math.cos(tilt) - tz * Math.sin(tilt);
          const tempZ = ty * Math.sin(tilt) + tz * Math.cos(tilt);
          ty = tempY;
          tz = tempZ;
        }
        break;
      }
      case ShapeType.BUDDHA: {
        // Abstract approximation using spheres/ellipsoids
        const r = Math.random();
        if (r < 0.2) {
          // Head
          const p = randomInSphere(0.8);
          tx = p.x; ty = p.y + 2.0; tz = p.z;
        } else if (r < 0.7) {
          // Body (Ellipsoid)
          const theta = Math.random() * Math.PI * 2;
          const phi = Math.random() * Math.PI;
          const rad = 1.6;
          tx = rad * Math.sin(phi) * Math.cos(theta);
          ty = (rad * 1.2) * Math.sin(phi) * Math.sin(theta);
          tz = rad * Math.cos(phi);
        } else {
          // Base (Flattened sphere)
          const p = randomInSphere(2.2);
          tx = p.x; ty = p.y * 0.4 - 1.5; tz = p.z;
        }
        break;
      }
      case ShapeType.FIREWORKS: {
        // Just a very dense center that will explode outward
        // We set targets to a sphere, but in the shader we might expand them further
        const p = randomInSphere(0.2); // Compressed initially
        tx = p.x; ty = p.y; tz = p.z;
        break;
      }
    }

    // Common Randomness Vector
    const rx = Math.random();
    const ry = Math.random();
    const rz = Math.random();
    const scale = 0.5 + Math.random();

    // Fill the trails
    for (let j = 0; j < TRAIL_LENGTH; j++) {
      const idx = i * TRAIL_LENGTH + j;
      
      // Initial Position (start at center or random to create fly-in effect)
      positions[idx * 3] = (Math.random() - 0.5) * 10;
      positions[idx * 3 + 1] = (Math.random() - 0.5) * 10;
      positions[idx * 3 + 2] = (Math.random() - 0.5) * 10;

      // Target Position (Same for all trail segments of a particle)
      targetPositions[idx * 3] = tx;
      targetPositions[idx * 3 + 1] = ty;
      targetPositions[idx * 3 + 2] = tz;

      // Randomness (Same for all trail segments)
      randomness[idx * 3] = rx;
      randomness[idx * 3 + 1] = ry;
      randomness[idx * 3 + 2] = rz;

      pScale[idx] = scale;
      trailIdx[idx] = j; // 0 to 4
    }
  }

  return { positions, targetPositions, randomness, pScale, trailIdx };
};