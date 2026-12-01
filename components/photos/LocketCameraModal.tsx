"use client";

import imageCompression from "browser-image-compression";
import {
  Check,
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
  caption?: string;
}

interface LocketCameraModalProps {
  open: boolean;
  latestPhotoUrl?: string | null;
  initialCaption?: string;
  onClose: () => void;
  onCaptured: (result: CapturedWebPResult) => void;
}

const EXCLUDED_BACK_LENS_KEYWORDS = [
  "ultra wide",
  "ultra-wide",
  "ultrawide",
  "telephoto",
  "dual",
  "triple",
  "0.5x",
  "macro",
];

function pickMainBackCamera(
  devices: MediaDeviceInfo[],
): MediaDeviceInfo | undefined {
  const videoInputs = devices.filter((d) => d.kind === "videoinput");
  const backCandidates = videoInputs.filter((d) => {
    const label = d.label.toLowerCase();
    return (
      (label.includes("back") || label.includes("rear") || label.includes("sau")) &&
      !EXCLUDED_BACK_LENS_KEYWORDS.some((kw) => label.includes(kw))
    );
  });
  return backCandidates[0];
}

export function LocketCameraModal({
  open,
  initialCaption = "",
  onClose,
  onCaptured,
}: LocketCameraModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);
  const lastTapRef = useRef<number>(0);

  const [facingMode, setFacingMode] = useState<"environment" | "user">(
    "environment",
  );
  const [flipSpin, setFlipSpin] = useState(false);
  const [flashOn, setFlashOn] = useState(false);
  const [screenFlashActive, setScreenFlashActive] = useState(false);
  const [zoomLevel, setZoomLevel] = useState<1 | 2>(1);
  const [hardwareZoomActive, setHardwareZoomActive] = useState(false);

  const [cameraReady, setCameraReady] = useState(false);
  const [cameraUnavailable, setCameraUnavailable] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [reviewItem, setReviewItem] = useState<{
    file: File;
    sizeKB: number;
    previewUrl: string;
  } | null>(null);
  const [caption, setCaption] = useState(initialCaption);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraReady(false);
    setHardwareZoomActive(false);
  }, []);

  const attachStream = useCallback(async (stream: MediaStream) => {
    streamRef.current = stream;
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
      await videoRef.current.play().catch(() => undefined);
    }
    setCameraReady(true);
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
        let stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1920 },
            height: { ideal: 1920 },
          },
          audio: false,
        });

        // Avoid iPhone 0.5x Ultra-Wide lens by preferring the main Back Camera deviceId
        if (mode === "environment" && navigator.mediaDevices.enumerateDevices) {
          try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            const mainBack = pickMainBackCamera(devices);
            const currentDeviceId = stream
              .getVideoTracks()[0]
              ?.getSettings?.().deviceId;

            if (mainBack && mainBack.deviceId && mainBack.deviceId !== currentDeviceId) {
              stream.getTracks().forEach((t) => t.stop());
              stream = await navigator.mediaDevices.getUserMedia({
                video: {
                  deviceId: { exact: mainBack.deviceId },
                  width: { ideal: 1920 },
                  height: { ideal: 1920 },
                },
                audio: false,
              });
            }
          } catch {
            // Keep initial stream if device switching fails
          }
        }

        await attachStream(stream);
      } catch {
        setCameraUnavailable(true);
      }
    },
    [attachStream, stopCamera],
  );

  useEffect(() => {
    if (open) {
      setFlashOn(false);
      setZoomLevel(1);
      setReviewItem(null);
      setCaption(initialCaption);
      void startCamera(facingMode);
    } else {
      stopCamera();
      setReviewItem((prev) => {
        if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
        return null;
      });
    }
    return () => {
      stopCamera();
    };
  }, [open, facingMode, initialCaption, startCamera, stopCamera]);

  async function toggleFlash() {
    const next = !flashOn;
    setFlashOn(next);
    const track = streamRef.current?.getVideoTracks()[0];
    if (
      facingMode === "environment" &&
      track &&
      typeof track.applyConstraints === "function"
    ) {
      try {
        await track.applyConstraints({
          advanced: [{ torch: next } as MediaTrackConstraintSet],
        });
      } catch {
        // Torch not supported on this device/browser
      }
    }
  }

  async function handleZoomChange(nextZoom: 1 | 2) {
    setZoomLevel(nextZoom);
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || typeof track.getCapabilities !== "function") {
      setHardwareZoomActive(false);
      return;
    }

    try {
      const caps = track.getCapabilities() as MediaTrackCapabilities & {
        zoom?: { min: number; max: number };
      };
      if (caps.zoom && caps.zoom.max >= 2) {
        const clamped = Math.min(caps.zoom.max, Math.max(caps.zoom.min, nextZoom));
        await track.applyConstraints({
          advanced: [{ zoom: clamped } as unknown as MediaTrackConstraintSet],
        });
        setHardwareZoomActive(true);
        return;
      }
    } catch {
      // Fallback to software zoom
    }
    setHardwareZoomActive(false);
  }

  function handleFlipCamera() {
    setFlipSpin((prev) => !prev);
    setFacingMode((prev) => (prev === "environment" ? "user" : "environment"));
  }

  function handleViewfinderTap() {
    if (reviewItem) return;
    const now = Date.now();
    if (now - lastTapRef.current < 320) {
      lastTapRef.current = 0;
      handleFlipCamera();
    } else {
      lastTapRef.current = now;
    }
  }

  async function compressToReview(rawFile: File) {
    setProcessing(true);
    setError(null);
    try {
      const compressed = await imageCompression(rawFile, {
        maxSizeMB: 0.15,
        maxWidthOrHeight: 1080,
        fileType: "image/webp",
        useWebWorker: true,
      });
      const previewUrl = URL.createObjectURL(compressed);
      const sizeKB = Math.max(1, Math.round(compressed.size / 1024));
      stopCamera();
      setReviewItem({ file: compressed, sizeKB, previewUrl });
    } catch {
      setError("Không thể nén ảnh. Vui lòng thử lại.");
    } finally {
      setProcessing(false);
    }
  }

  function captureVideoFrame() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      nativeCameraInputRef.current?.click();
      return;
    }

    const baseSize = Math.min(video.videoWidth, video.videoHeight);
    const effectiveZoom = !hardwareZoomActive && zoomLevel === 2 ? 2 : 1;
    const cropSize = baseSize / effectiveZoom;
    const sx = (video.videoWidth - cropSize) / 2;
    const sy = (video.videoHeight - cropSize) / 2;

    const targetSize = 1080;
    const canvas = document.createElement("canvas");
    canvas.width = targetSize;
    canvas.height = targetSize;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (facingMode === "user") {
      ctx.translate(targetSize, 0);
      ctx.scale(-1, 1);
    }

    ctx.drawImage(
      video,
      sx,
      sy,
      cropSize,
      cropSize,
      0,
      0,
      targetSize,
      targetSize,
    );

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `locket-${Date.now()}.webp`, {
          type: "image/webp",
        });
        void compressToReview(file);
      },
      "image/webp",
      0.92,
    );
  }

  function handleShutterClick() {
    if (processing) return;

    if (cameraUnavailable || !cameraReady) {
      nativeCameraInputRef.current?.click();
      return;
    }

    if (flashOn && facingMode === "user") {
      setScreenFlashActive(true);
      setTimeout(() => {
        captureVideoFrame();
        setScreenFlashActive(false);
      }, 180);
      return;
    }

    captureVideoFrame();
  }

  function handleFileSelected(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    void compressToReview(file);
  }

  function handleRetake() {
    if (reviewItem?.previewUrl) {
      URL.revokeObjectURL(reviewItem.previewUrl);
    }
    setReviewItem(null);
    void startCamera(facingMode);
  }

  function handleConfirmReview() {
    if (!reviewItem) return;
    const trimmed = caption.trim();
    const confirmed = reviewItem;
    setReviewItem(null);
    onCaptured({
      file: confirmed.file,
      sizeKB: confirmed.sizeKB,
      previewUrl: confirmed.previewUrl,
      caption: trimmed || undefined,
    });
    onClose();
  }

  if (!open) return null;

  const isSoftwareZoom2x = !hardwareZoomActive && zoomLevel === 2;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chụp ảnh Locket"
      className="fixed inset-0 z-50 bg-zinc-950/95 backdrop-blur-2xl text-white flex flex-col justify-between px-5 pt-safe pb-safe"
    >
      {/* Low-light Selfie Screen Flash */}
      {screenFlashActive && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-50 bg-white pointer-events-none"
        />
      )}

      {/* Top Bar: Close (Left) | Flash (Right) */}
      <div className="flex items-center justify-between pt-4 pb-2">
        <button
          type="button"
          onClick={() => {
            if (reviewItem?.previewUrl) {
              URL.revokeObjectURL(reviewItem.previewUrl);
            }
            setReviewItem(null);
            stopCamera();
            onClose();
          }}
          aria-label="Đóng camera"
          className="w-10 h-10 rounded-full bg-white/10 border border-white/10 text-white hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {!reviewItem ? (
          <button
            type="button"
            onClick={() => void toggleFlash()}
            aria-label={flashOn ? "Tắt flash" : "Bật flash"}
            className={`w-10 h-10 rounded-full border flex items-center justify-center transition-colors cursor-pointer ${
              flashOn
                ? "bg-blue-500 border-blue-400 text-white"
                : "bg-white/10 border-white/10 text-white hover:bg-white/20"
            }`}
          >
            {flashOn ? (
              <Zap className="w-5 h-5" />
            ) : (
              <ZapOff className="w-5 h-5" />
            )}
          </button>
        ) : (
          <div className="w-10 h-10" aria-hidden="true" />
        )}
      </div>

      {/* Center Squircle Viewfinder (1:1 rounded-[40px]) */}
      <div className="flex-1 flex flex-col items-center justify-center">
        <div
          onClick={handleViewfinderTap}
          className="relative w-full max-w-90 aspect-square rounded-[40px] overflow-hidden bg-zinc-900 ring-1 ring-white/15 shadow-2xl flex items-center justify-center"
        >
          {reviewItem ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={reviewItem.previewUrl}
                alt="Ảnh vừa chụp"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-4 bottom-4">
                <input
                  type="text"
                  maxLength={200}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Thêm ghi chú cho ảnh..."
                  className="w-full rounded-full bg-black/45 backdrop-blur-md border border-white/15 px-4 py-2 text-base text-white placeholder:text-white/70 text-center focus:outline-none focus:border-blue-400"
                />
              </div>
            </>
          ) : cameraUnavailable ? (
            <div className="px-6 text-center space-y-3">
              <p className="text-sm font-medium text-zinc-200">
                Trình duyệt chưa cấp quyền camera trực tiếp.
              </p>
              <button
                type="button"
                onClick={() => nativeCameraInputRef.current?.click()}
                className="px-4 py-2 rounded-full bg-blue-600 text-white text-xs font-semibold cursor-pointer"
              >
                Mở camera gốc iPhone
              </button>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className={`w-full h-full object-cover transition-transform duration-200 ${
                  facingMode === "user"
                    ? isSoftwareZoom2x
                      ? "-scale-x-200 scale-y-200"
                      : "-scale-x-100"
                    : isSoftwareZoom2x
                      ? "scale-200"
                      : "scale-100"
                }`}
              />
              {!cameraReady && (
                <div className="absolute inset-0 flex items-center justify-center bg-zinc-900/80">
                  <Loader2 className="w-7 h-7 animate-spin text-blue-500" />
                </div>
              )}

              {/* Frosted 1x | 2x Zoom Pill */}
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute bottom-3.5 left-1/2 -translate-x-1/2 flex items-center gap-1 p-1 rounded-full bg-black/45 backdrop-blur-md border border-white/15"
              >
                {([1, 2] as const).map((z) => {
                  const active = zoomLevel === z;
                  return (
                    <button
                      key={z}
                      type="button"
                      onClick={() => void handleZoomChange(z)}
                      className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                        active
                          ? "bg-white text-zinc-950"
                          : "text-white/80 hover:text-white"
                      }`}
                    >
                      {z}x
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {processing && (
            <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex flex-col items-center justify-center gap-2">
              <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
              <span className="text-xs font-medium text-zinc-200">
                Đang tối ưu WebP...
              </span>
            </div>
          )}
        </div>

        {error && (
          <p className="mt-3 text-xs text-rose-400 text-center">{error}</p>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="pb-5 space-y-3">
        {reviewItem ? (
          <div className="relative flex items-center justify-center max-w-[320px] mx-auto">
            <button
              type="button"
              onClick={handleRetake}
              aria-label="Chụp lại"
              className="absolute left-0 w-12 h-12 rounded-full bg-white/10 border border-white/15 text-white hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={handleConfirmReview}
              aria-label="Xác nhận và lưu ảnh"
              className="w-18 h-18 rounded-full bg-blue-600 hover:bg-blue-500 text-white shadow-xl shadow-blue-500/30 flex items-center justify-center active:scale-90 transition-all cursor-pointer"
            >
              <Check className="w-8 h-8" strokeWidth={2.75} />
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-around max-w-[320px] mx-auto">
              {/* Library */}
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                disabled={processing}
                aria-label="Chọn từ thư viện"
                className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 text-white hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
              >
                <ImagePlus className="w-5 h-5" />
              </button>

              {/* Locket Shutter */}
              <button
                type="button"
                onClick={handleShutterClick}
                disabled={processing}
                aria-label="Chụp ảnh"
                className="w-20 h-20 rounded-full border-4 border-blue-500 p-1.5 flex items-center justify-center transition-transform cursor-pointer disabled:opacity-50"
              >
                <span className="w-full h-full rounded-full bg-white active:scale-90 transition-transform block" />
              </button>

              {/* Flip Camera */}
              <button
                type="button"
                onClick={handleFlipCamera}
                disabled={processing}
                aria-label="Xoay camera trước sau"
                className="w-12 h-12 rounded-full bg-white/10 border border-white/15 text-white hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-5 h-5 transition-transform duration-300 ${
                    flipSpin ? "rotate-180" : "rotate-0"
                  }`}
                />
              </button>
            </div>

            <div className="text-center">
              <button
                type="button"
                onClick={() => nativeCameraInputRef.current?.click()}
                className="text-[11px] font-medium text-white/55 hover:text-white/85 underline underline-offset-2 cursor-pointer"
              >
                Mở camera gốc iPhone
              </button>
            </div>
          </>
        )}
      </div>

      {/* Hidden File Inputs */}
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
