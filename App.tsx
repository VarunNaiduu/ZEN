import React, { useState } from 'react';
import ParticleSystem from './components/ParticleSystem';
import HandTracker from './components/HandTracker';
import Controls from './components/Controls';
import { ShapeType } from './types';
import { Hand } from 'lucide-react';

const App: React.FC = () => {
  const [shape, setShape] = useState<ShapeType>(ShapeType.HEART);
  const [color, setColor] = useState<string>('#00ffff');
  const [handTension, setHandTension] = useState<number>(0);
  const [isDetected, setIsDetected] = useState<boolean>(false);

  // Debounced tension update for UI smoothness, though Particles receive raw for responsiveness
  const handleTensionUpdate = (tension: number, detected: boolean) => {
    setHandTension(tension);
    setIsDetected(detected);
  };

  return (
    <div className="relative w-full h-screen overflow-hidden bg-black select-none">
      
      {/* Background/Particle Layer */}
      <ParticleSystem 
        shape={shape} 
        color={color} 
        handTension={handTension}
        isDetected={isDetected}
      />

      {/* Foreground UI Layer */}
      <div className="absolute top-0 left-0 w-full p-6 pointer-events-none z-10 flex flex-col items-center">
        <h1 className="text-4xl font-bold tracking-[0.2em] text-transparent bg-clip-text bg-gradient-to-b from-white to-white/20 drop-shadow-sm">
          ZEN PARTICLES
        </h1>
        <p className="text-white/50 mt-2 text-sm tracking-widest uppercase flex items-center gap-2 animate-pulse">
           <Hand size={14} /> Open hand to expand • Fist to contract
        </p>
      </div>

      {/* Hand Tracker (Top Right) - pointer events enabled internally */}
      <HandTracker onTensionUpdate={handleTensionUpdate} />

      {/* Controls (Bottom) - pointer events enabled internally */}
      <Controls 
        currentShape={shape}
        onShapeChange={setShape}
        currentColor={color}
        onColorChange={setColor}
        tension={handTension}
      />
    </div>
  );
};

export default App;