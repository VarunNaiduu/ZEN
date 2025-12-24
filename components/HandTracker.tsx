import React, { useEffect, useRef, useState } from 'react';
import { FilesetResolver, HandLandmarker, DrawingUtils } from '@mediapipe/tasks-vision';
import { Camera, RefreshCw, AlertCircle } from 'lucide-react';

interface HandTrackerProps {
  onTensionUpdate: (tension: number, isDetected: boolean) => void;
}

const HandTracker: React.FC<HandTrackerProps> = ({ onTensionUpdate }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const handLandmarkerRef = useRef<HandLandmarker | null>(null);
  const requestRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;

    const setupMediaPipe = async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0/wasm"
        );
        
        if (!active) return;

        handLandmarkerRef.current = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
            delegate: "GPU"
          },
          runningMode: "VIDEO",
          numHands: 1
        });

        startCamera();
      } catch (err) {
        console.error(err);
        setError("Failed to load AI models.");
        setLoading(false);
      }
    };

    setupMediaPipe();

    return () => {
      active = false;
      if (handLandmarkerRef.current) handLandmarkerRef.current.close();
      if (videoRef.current && videoRef.current.srcObject) {
        const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
        tracks.forEach(track => track.stop());
      }
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, []);

  const startCamera = async () => {
    if (!videoRef.current) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { width: 320, height: 240 } 
      });
      videoRef.current.srcObject = stream;
      videoRef.current.addEventListener('loadeddata', predictWebcam);
      setLoading(false);
    } catch (err) {
      setError("Camera access denied.");
      setLoading(false);
    }
  };

  const calculateTension = (landmarks: any[]): number => {
    // 0 is wrist
    // 8 (index tip), 12 (middle tip), 16 (ring tip), 20 (pinky tip)
    // 0 to 9 (middle finger mcp) is a good proxy for hand size
    
    const wrist = landmarks[0];
    const middleMCP = landmarks[9];
    
    const handSize = Math.sqrt(
      Math.pow(middleMCP.x - wrist.x, 2) + 
      Math.pow(middleMCP.y - wrist.y, 2) + 
      Math.pow(middleMCP.z - wrist.z, 2)
    );

    const tips = [8, 12, 16, 20];
    let totalDist = 0;

    tips.forEach(idx => {
      const tip = landmarks[idx];
      const dist = Math.sqrt(
        Math.pow(tip.x - wrist.x, 2) + 
        Math.pow(tip.y - wrist.y, 2) + 
        Math.pow(tip.z - wrist.z, 2)
      );
      totalDist += dist;
    });

    const avgDist = totalDist / 4;
    
    // Normalize logic:
    // Open hand: avgDist is large (approx 1.8 to 2.2 times handSize)
    // Closed fist: avgDist is small (approx 0.8 to 1.0 times handSize)
    
    const ratio = avgDist / handSize;
    
    // Empirical mapping
    // Ratio ~2.0 -> Tension 0.0 (Open)
    // Ratio ~0.9 -> Tension 1.0 (Closed)
    
    let tension = (2.0 - ratio) / 1.1; 
    tension = Math.max(0, Math.min(1, tension));
    
    return tension;
  };

  const predictWebcam = () => {
    if (!handLandmarkerRef.current || !videoRef.current || !canvasRef.current) return;
    
    const startTimeMs = performance.now();
    const result = handLandmarkerRef.current.detectForVideo(videoRef.current, startTimeMs);
    
    const canvasCtx = canvasRef.current.getContext("2d");
    if (canvasCtx) {
      canvasCtx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      
      if (result.landmarks && result.landmarks.length > 0) {
        const drawingUtils = new DrawingUtils(canvasCtx);
        for (const landmarks of result.landmarks) {
          drawingUtils.drawConnectors(landmarks, HandLandmarker.HAND_CONNECTIONS, {
            color: "#00FF00",
            lineWidth: 2
          });
          drawingUtils.drawLandmarks(landmarks, {
            color: "#FF0000",
            lineWidth: 1,
            radius: 3
          });

          const t = calculateTension(landmarks);
          onTensionUpdate(t, true);
        }
      } else {
        onTensionUpdate(0, false);
      }
    }

    requestRef.current = requestAnimationFrame(predictWebcam);
  };

  return (
    <div className="fixed top-4 right-4 w-40 h-32 bg-black/50 backdrop-blur-md rounded-xl border border-white/10 overflow-hidden shadow-2xl z-50">
      {/* Video Elements */}
      <video 
        ref={videoRef} 
        autoPlay 
        playsInline 
        muted 
        className="absolute top-0 left-0 w-full h-full object-cover opacity-50"
      />
      <canvas 
        ref={canvasRef} 
        className="absolute top-0 left-0 w-full h-full object-cover"
        width={320}
        height={240}
      />
      
      {/* UI Overlay */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        {loading && <RefreshCw className="w-6 h-6 text-white animate-spin" />}
        {error && (
          <div className="text-center p-2">
             <AlertCircle className="w-6 h-6 text-red-500 mx-auto mb-1" />
             <p className="text-xs text-red-400 font-bold">Cam Error</p>
          </div>
        )}
      </div>

      {error && !loading && (
        <button 
          onClick={() => { setError(null); setLoading(true); startCamera(); }}
          className="absolute bottom-2 left-1/2 -translate-x-1/2 text-xs bg-white/10 hover:bg-white/20 px-2 py-1 rounded text-white pointer-events-auto"
        >
          Retry
        </button>
      )}
    </div>
  );
};

export default HandTracker;