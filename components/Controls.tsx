import React from 'react';
import { ShapeType } from '../types';
import { Heart, Flower, Globe, Zap, Disc, Circle, Activity } from 'lucide-react';

interface ControlsProps {
  currentShape: ShapeType;
  onShapeChange: (s: ShapeType) => void;
  currentColor: string;
  onColorChange: (c: string) => void;
  tension: number;
}

const SHAPE_ICONS: Record<ShapeType, React.ReactNode> = {
  [ShapeType.SPHERE]: <Circle size={20} />,
  [ShapeType.HEART]: <Heart size={20} />,
  [ShapeType.FLOWER]: <Flower size={20} />,
  [ShapeType.SATURN]: <Disc size={20} />,
  [ShapeType.BUDDHA]: <Globe size={20} />, // Fallback icon
  [ShapeType.FIREWORKS]: <Zap size={20} />,
};

const COLORS = [
  '#00ffff', // Cyan
  '#ff00ff', // Magenta
  '#ffff00', // Yellow
  '#ff3333', // Red
  '#33ff33', // Green
  '#ffffff', // White
];

const Controls: React.FC<ControlsProps> = ({
  currentShape,
  onShapeChange,
  currentColor,
  onColorChange,
  tension,
}) => {
  return (
    <div className="fixed bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-4 z-40 w-full max-w-2xl px-4">
      
      {/* Status Bar */}
      <div className="w-64 h-2 bg-gray-800/50 rounded-full overflow-hidden backdrop-blur-sm border border-white/10 flex items-center">
        <div 
          className="h-full bg-gradient-to-r from-blue-500 to-purple-500 transition-all duration-100 ease-linear"
          style={{ width: `${tension * 100}%` }}
        />
      </div>
      <div className="text-xs text-gray-400 font-mono flex items-center gap-2">
        <Activity size={12} />
        <span>TENSION: {(tension * 100).toFixed(0)}%</span>
      </div>

      {/* Main Control Panel */}
      <div className="bg-black/40 backdrop-blur-xl border border-white/10 rounded-2xl p-4 flex flex-col md:flex-row gap-6 shadow-2xl">
        
        {/* Shape Selectors */}
        <div className="flex gap-2 justify-center">
          {Object.values(ShapeType).map((shape) => (
            <button
              key={shape}
              onClick={() => onShapeChange(shape)}
              className={`p-3 rounded-xl transition-all duration-300 relative group
                ${currentShape === shape 
                  ? 'bg-white/20 text-white shadow-[0_0_15px_rgba(255,255,255,0.3)] scale-110' 
                  : 'bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white'
                }`}
              title={shape}
            >
              {SHAPE_ICONS[shape]}
              {currentShape === shape && (
                <span className="absolute inset-0 rounded-xl animate-ping bg-white/10 pointer-events-none" />
              )}
            </button>
          ))}
        </div>

        {/* Divider */}
        <div className="hidden md:block w-px bg-white/10" />

        {/* Color Selectors */}
        <div className="flex gap-3 items-center justify-center">
          {COLORS.map((color) => (
            <button
              key={color}
              onClick={() => onColorChange(color)}
              className={`w-6 h-6 rounded-full transition-transform duration-200 border border-white/20
                ${currentColor === color ? 'scale-125 ring-2 ring-white/50' : 'hover:scale-110'}
              `}
              style={{ backgroundColor: color, boxShadow: `0 0 10px ${color}40` }}
            />
          ))}
        </div>

      </div>
    </div>
  );
};

export default Controls;