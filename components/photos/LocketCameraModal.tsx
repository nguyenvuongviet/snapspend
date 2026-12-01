"use client";

import imageCompression from "browser-image-compression";
import {
  Camera,
  ImagePlus,
  Loader2,
  RefreshCw,
  X,
  Zap,
  ZapOff,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";

export interface CapturedWebPResult {
  file: File;
  sizeKB: number;
  previewUrl: string;
}

interface LocketCameraModalProps {
  open: boolean;
  latestPhotoUrl?: string | null;
  onClose: () => void;
  onCaptured: (result: CapturedWebPResult) => void;
}

export function LocketCameraModal({
  open,
  latestPhotoUrl = null,
  onClose,
  onCaptured,
}: LocketCameraModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);

  const [facingMode, setFacingMode] = useState<"environment" | "user">(
    "environment",
  );
  const [flashOn, setFlashOn] = useState(false);
  const [zoomLevel, setZoomLevel] = useState<1 | 2>(1);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraUnavailable, setCameraUnavailable] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
  }, []);

  const startCamera = useCallback(
    async (mode: "environment" | "user") => {
      stopCamera();
      setError(null);
      setCameraUnavailable(false);

      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        setCameraUnavailable(true);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1200 },
            height: { ideal: 1200 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setCameraReady(true);
      } catch {
        setCameraUnavailable(true);
      }
    },
    [stopCamera],
  );

  useEffect(() => {
    if (open) {
      setFlashOn(false);
      setZoomLevel(1);
      void startCamera(facingMode);
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [open, facingMode, startCamera, stopCamera]);

  async function toggleFlash() {
    const next = !flashOn;
    setFlashOn(next);
    const track = streamRef.current?.getVideoTracks()[0];
    if (track && typeof track.applyConstraints === "function") {
      try {
        await track.applyConstraints({
          advanced: [{ torch: next } as MediaTrackConstraintSet],
        });
      } catch {
        // Torch not supported on this device/browser
      }
    }
  }

  async function compressAndFinish(rawFile: File) {
    setProcessing(true);
    setError(null);
    try {
      const compressed = await imageCompression(rawFile, {
        maxSizeMB: 0.15,
        maxWidthOrHeight: 1200,
        fileType: "image/webp",
        useWebWorker: true,
      });
      const previewUrl = URL.createObjectURL(compressed);
      const sizeKB = Math.max(1, Math.round(compressed.size / 1024));
      stopCamera();
      onCaptured({ file: compressed, sizeKB, previewUrl });
      onClose();
    } catch {
      setError("Không thể nén ảnh. Vui lòng thử lại.");
    } finally {
      setProcessing(false);
    }
  }

  function handleShutterClick() {
    if (processing) return;

    // Fallback for HTTP LAN on iPhone where getUserMedia is blocked
    if (cameraUnavailable || !cameraReady) {
      nativeCameraInputRef.current?.click();
      return;
    }

    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      nativeCameraInputRef.current?.click();
      return;
    }

    const baseSize = Math.min(video.videoWidth, video.videoHeight);
    const cropSize = zoomLevel === 2 ? baseSize / 2 : baseSize;
    const sx = (video.videoWidth - cropSize) / 2;
    const sy = (video.videoHeight - cropSize) / 2;

    const canvas = document.createElement("canvas");
    canvas.width = cropSize;
    canvas.height = cropSize;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (facingMode === "user") {
      ctx.translate(cropSize, 0);
      ctx.scale(-1, 1);
    }

    ctx.drawImage(video, sx, sy, cropSize, cropSize, 0, 0, cropSize, cropSize);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `locket-${Date.now()}.webp`, {
          type: "image/webp",
        });
        void compressAndFinish(file);
      },
      "image/webp",
      0.92,
    );
  }

  function handleFileSelected(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    void compressAndFinish(file);
  }

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chụp ảnh Locket"
      className="fixed inset-0 z-50 bg-black text-white flex flex-col justify-between px-5 pt-safe pb-safe"
    >
      {/* Top Bar: Flash | Close | Zoom */}
      <div className="flex items-center justify-between pt-4 pb-2">
        <button
          type="button"
          onClick={() => void toggleFlash()}
          aria-label={flashOn ? "Tắt flash" : "Bật flash"}
          className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
            flashOn
              ? "bg-blue-500 text-white"
              : "bg-zinc-900/80 text-zinc-200 hover:bg-zinc-800"
          }`}
        >
          {flashOn ? (
            <Zap className="w-5 h-5" />
          ) : (
            <ZapOff className="w-5 h-5" />
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            stopCamera();
            onClose();
          }}
          aria-label="Đóng camera"
          className="w-10 h-10 rounded-full bg-zinc-900/80 text-zinc-200 hover:bg-zinc-800 flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => setZoomLevel((z) => (z === 1 ? 2 : 1))}
          aria-label="Chuyển mức zoom"
          className="w-10 h-10 rounded-full bg-zinc-900/80 text-xs font-bold text-zinc-100 hover:bg-zinc-800 flex items-center justify-center transition-colors cursor-pointer"
        >
          {zoomLevel}x
        </button>
      </div>

      {/* Center Square Viewfinder */}
      <div className="relative w-full max-w-md mx-auto aspect-square rounded-4xl overflow-hidden bg-zinc-950 border border-zinc-800 flex items-center justify-center">
        <video
          ref={videoRef}
          playsInline
          muted
          className={`w-full h-full object-cover transition-transform duration-200 ${
            cameraReady ? "block" : "hidden"
          } ${facingMode === "user" ? "-scale-x-100" : ""} ${
            zoomLevel === 2 ? "scale-150" : "scale-100"
          }`}
        />

        {!cameraReady && (
          <div className="flex flex-col items-center justify-center text-center px-6 gap-3">
            <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center">
              <Camera className="w-7 h-7 text-blue-500" />
            </div>
            <p className="text-sm font-medium text-zinc-200">
              {cameraUnavailable
                ? "Chạm nút chụp bên dưới để mở Camera"
                : "Đang khởi động camera..."}
            </p>
            {cameraUnavailable && (
              <p className="text-xs text-zinc-400">
                Trình duyệt đang dùng HTTP LAN nên sẽ mở camera gốc của thiết
                bị.
              </p>
            )}
          </div>
        )}

        {processing && (
          <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center gap-2">
            <Loader2 className="w-7 h-7 animate-spin text-blue-500" />
            <span className="text-xs font-medium text-zinc-200">
              Đang nén ảnh WebP...
            </span>
          </div>
        )}
      </div>

      {error && (
        <p className="text-center text-xs text-rose-400 px-4">{error}</p>
      )}

      {/* Bottom Controls: Gallery | Shutter | Flip */}
      <div className="flex items-center justify-around max-w-md w-full mx-auto pb-6 pt-2">
        {/* Bottom-left: Gallery */}
        <button
          type="button"
          disabled={processing}
          onClick={() => galleryInputRef.current?.click()}
          aria-label="Chọn ảnh từ thư viện"
          className="w-12 h-12 rounded-2xl overflow-hidden bg-zinc-900 border border-zinc-700 flex items-center justify-center hover:border-zinc-500 transition-colors cursor-pointer disabled:opacity-50"
        >
          {latestPhotoUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={latestPhotoUrl}
              alt="Thư viện"
              className="w-full h-full object-cover"
            />
          ) : (
            <ImagePlus className="w-5 h-5 text-zinc-200" />
          )}
        </button>

        {/* Center: Large Locket Shutter with Blue Ring */}
        <button
          type="button"
          disabled={processing}
          onClick={handleShutterClick}
          aria-label="Chụp ảnh"
          className="w-20 h-20 rounded-full border-4 border-[#3B82F6] p-1.5 bg-transparent active:scale-95 transition-transform cursor-pointer disabled:opacity-50"
        >
          <span className="block w-full h-full rounded-full bg-white" />
        </button>

        {/* Bottom-right: Flip Camera */}
        <button
          type="button"
          disabled={processing}
          onClick={() =>
            setFacingMode((m) => (m === "environment" ? "user" : "environment"))
          }
          aria-label="Xoay camera trước/sau"
          className="w-12 h-12 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-100 hover:bg-zinc-800 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className="w-5 h-5" />
        </button>
      </div>

      {/* Hidden Inputs */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileSelected}
        className="hidden"
      />
      <input
        ref={nativeCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileSelected}
        className="hidden"
      />
    </div>
  );
}
