export enum ShapeType {
  SPHERE = 'Sphere',
  HEART = 'Heart',
  FLOWER = 'Flower',
  SATURN = 'Saturn',
  BUDDHA = 'Buddha',
  FIREWORKS = 'Fireworks',
}

export interface ParticleConfig {
  color: string;
  shape: ShapeType;
  particleCount: number;
}

export interface HandData {
  tension: number; // 0.0 (Open) to 1.0 (Fist)
  isDetected: boolean;
}