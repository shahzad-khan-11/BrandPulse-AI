import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Camera, CheckCircle2, RotateCw, Upload, ZoomIn } from 'lucide-react';
import api from '../../services/api';
import type { User } from '../../context/AuthContext';
import { Button, Modal, useToast } from '../ui';

interface AvatarEditorModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  onUploaded: (updatedUser: User) => void;
}

const VALID_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const CROP_VIEWPORT_PX = 176;

/**
 * Interactive circular profile photo cropper with live preview and real multipart upload progress.
 */
export const AvatarEditorModal: React.FC<AvatarEditorModalProps> = ({
  open,
  onClose,
  user,
  onUploaded,
}) => {
  const { success: toastSuccess, error: toastError } = useToast();
  const shouldReduceMotion = useReducedMotion();

  const [tempFile, setTempFile] = useState<File | null>(null);
  const [tempPreviewUrl, setTempPreviewUrl] = useState('');
  const [zoom, setZoom] = useState(1);
  const [minZoom, setMinZoom] = useState(0.2);
  const [rotation, setRotation] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [fileError, setFileError] = useState('');

  const imgRef = useRef<HTMLImageElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string>('');

  const revokeObjectUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = '';
    }
  }, []);

  const resetState = useCallback(() => {
    revokeObjectUrl();
    setTempFile(null);
    setTempPreviewUrl('');
    setZoom(1);
    setMinZoom(0.2);
    setRotation(0);
    setDragOver(false);
    setPanOffset({ x: 0, y: 0 });
    setUploading(false);
    setUploadProgress(0);
    setFileError('');
  }, [revokeObjectUrl]);

  useEffect(() => {
    if (!open) {
      resetState();
    }
    return () => {
      revokeObjectUrl();
    };
  }, [open, resetState, revokeObjectUrl]);

  const clampOffset = useCallback(
    (x: number, y: number, currentZoom: number) => {
      if (!tempPreviewUrl || !imgRef.current) return { x, y };
      const imgWidth = imgRef.current.naturalWidth;
      const imgHeight = imgRef.current.naturalHeight;
      if (!imgWidth || !imgHeight) return { x, y };

      const isSwapped = (rotation / 90) % 2 !== 0;
      const imgRatio = isSwapped ? imgHeight / imgWidth : imgWidth / imgHeight;

      let w = CROP_VIEWPORT_PX * currentZoom;
      let h = CROP_VIEWPORT_PX * currentZoom;
      if (imgRatio > 1) {
        w = CROP_VIEWPORT_PX * imgRatio * currentZoom;
      } else {
        h = (CROP_VIEWPORT_PX / imgRatio) * currentZoom;
      }

      const maxX = w > CROP_VIEWPORT_PX ? (w - CROP_VIEWPORT_PX) / 2 : 0;
      const maxY = h > CROP_VIEWPORT_PX ? (h - CROP_VIEWPORT_PX) / 2 : 0;

      return {
        x: Math.max(-maxX, Math.min(maxX, x)),
        y: Math.max(-maxY, Math.min(maxY, y)),
      };
    },
    [tempPreviewUrl, rotation]
  );

  useEffect(() => {
    if (tempPreviewUrl) {
      setPanOffset((prev) => clampOffset(prev.x, prev.y, zoom));
    }
  }, [rotation, zoom, tempPreviewUrl, clampOffset]);

  const loadSelectedFile = (selectedFile: File) => {
    setFileError('');
    if (!VALID_MIME_TYPES.includes(selectedFile.type)) {
      const msg = 'Unsupported format. Please select a JPG, PNG, or WEBP image.';
      setFileError(msg);
      toastError('Invalid file type', msg);
      return;
    }
    if (selectedFile.size > MAX_FILE_BYTES) {
      const msg = 'Image exceeds 5 MB. Please choose a smaller file.';
      setFileError(msg);
      toastError('File too large', msg);
      return;
    }

    revokeObjectUrl();
    const objectUrl = URL.createObjectURL(selectedFile);
    objectUrlRef.current = objectUrl;

    const img = new Image();
    img.src = objectUrl;
    img.onload = () => {
      const imgRatio = img.width / img.height || 1;
      const fitZoom = Math.max(0.2, Math.min(1, imgRatio, 1 / imgRatio));
      setTempFile(selectedFile);
      setTempPreviewUrl(objectUrl);
      setZoom(fitZoom);
      setMinZoom(fitZoom);
      setRotation(0);

      const initialY = imgRatio < 1 ? 0.18 * (CROP_VIEWPORT_PX / imgRatio) * fitZoom : 0;
      setPanOffset({ x: 0, y: initialY });
    };
    img.onerror = () => {
      setFileError('Could not read the selected image file.');
    };
  };

  const handleUploadCroppedPhoto = () => {
    if (!tempFile || uploading) return;

    const img = new Image();
    img.src = tempPreviewUrl;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setFileError('Canvas processing is unavailable in this browser.');
        return;
      }

      const outputSize = 320;
      canvas.width = outputSize;
      canvas.height = outputSize;
      ctx.clearRect(0, 0, outputSize, outputSize);
      ctx.save();

      const scaleFactor = outputSize / CROP_VIEWPORT_PX;
      ctx.translate(
        outputSize / 2 + panOffset.x * scaleFactor,
        outputSize / 2 + panOffset.y * scaleFactor
      );
      ctx.rotate((rotation * Math.PI) / 180);

      const imgRatio = img.width / img.height || 1;
      let drawWidth = outputSize * zoom;
      let drawHeight = outputSize * zoom;
      if (imgRatio > 1) {
        drawHeight = (outputSize / imgRatio) * zoom;
      } else {
        drawWidth = outputSize * imgRatio * zoom;
      }

      ctx.drawImage(img, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
      ctx.restore();

      canvas.toBlob(async (blob) => {
        if (!blob) {
          setFileError('Failed to prepare image for upload.');
          return;
        }

        const croppedFile = new File([blob], 'profile-avatar.png', { type: 'image/png' });
        const formData = new FormData();
        formData.append('profileImage', croppedFile);

        setUploading(true);
        setUploadProgress(15);
        setFileError('');

        try {
          const res = await api.put('/users/profile', formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
            onUploadProgress: (progressEvent) => {
              if (progressEvent.total) {
                const pct = Math.min(
                  95,
                  Math.max(20, Math.round((progressEvent.loaded * 100) / progressEvent.total))
                );
                setUploadProgress(pct);
              }
            },
          });

          if (res.data?.success && res.data?.data) {
            setUploadProgress(100);
            if (user) {
              localStorage.removeItem(`avatar-removed-${user._id || user.id}`);
            }
            onUploaded(res.data.data);
            toastSuccess('Profile photo updated', 'Your new photo is live across BrandPulse AI.');
            onClose();
          } else {
            setFileError('Unexpected response from server while uploading photo.');
          }
        } catch (err: unknown) {
          const apiErr = err as { response?: { data?: { message?: string } } };
          const msg = apiErr.response?.data?.message || 'Unable to upload photo. Please try again.';
          setFileError(msg);
          toastError('Upload failed', msg);
        } finally {
          setUploading(false);
        }
      }, 'image/png');
    };
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!uploading) onClose();
      }}
      title="Update profile photo"
      subtitle="Upload a photo and drag to frame your avatar."
      icon={<Camera className="h-4.5 w-4.5" />}
      size="md"
    >
      <div className="space-y-4">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!uploading) setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            if (!uploading && e.dataTransfer.files?.[0]) {
              loadSelectedFile(e.dataTransfer.files[0]);
            }
          }}
          className={`border-2 border-dashed rounded-2xl p-6 text-center transition-colors min-h-[220px] flex flex-col justify-center items-center ${
            dragOver
              ? 'border-[#635BFF] bg-[#EDE9FE]/50'
              : 'border-[#E2E8F0] bg-[#F7F8FC]'
          }`}
        >
          {tempPreviewUrl ? (
            <div className="space-y-2.5 flex flex-col items-center">
              <div
                onMouseDown={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                  setDragStart({ x: e.clientX - panOffset.x, y: e.clientY - panOffset.y });
                }}
                onMouseMove={(e) => {
                  if (!isDragging) return;
                  setPanOffset(clampOffset(e.clientX - dragStart.x, e.clientY - dragStart.y, zoom));
                }}
                onMouseUp={() => setIsDragging(false)}
                onMouseLeave={() => setIsDragging(false)}
                onTouchStart={(e) => {
                  if (e.touches.length !== 1) return;
                  setIsDragging(true);
                  setDragStart({
                    x: e.touches[0].clientX - panOffset.x,
                    y: e.touches[0].clientY - panOffset.y,
                  });
                }}
                onTouchMove={(e) => {
                  if (!isDragging || e.touches.length !== 1) return;
                  setPanOffset(
                    clampOffset(
                      e.touches[0].clientX - dragStart.x,
                      e.touches[0].clientY - dragStart.y,
                      zoom
                    )
                  );
                }}
                onTouchEnd={() => setIsDragging(false)}
                className="relative h-44 w-44 rounded-full overflow-hidden border-4 border-white ring-2 ring-[#635BFF]/35 shadow-sm flex items-center justify-center bg-white select-none"
                style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
              >
                <img
                  ref={imgRef}
                  src={tempPreviewUrl}
                  alt="Avatar crop preview"
                  className="object-contain max-w-none origin-center pointer-events-none select-none"
                  draggable={false}
                  style={{
                    transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoom}) rotate(${rotation}deg)`,
                    width: '100%',
                    height: '100%',
                    transition: isDragging ? 'none' : 'transform 0.15s ease-out',
                  }}
                />
              </div>
              <p className="text-[11px] text-[#64748B]">Drag inside the circle to adjust framing</p>
            </div>
          ) : (
            <div className="space-y-2.5 max-w-xs">
              <div className="h-12 w-12 rounded-2xl bg-[#EDE9FE] text-[#635BFF] flex items-center justify-center mx-auto">
                <Upload className="h-5 w-5" />
              </div>
              <p className="text-xs font-semibold text-[#111827]">
                Drop an image here, or browse from your device
              </p>
              <p className="text-[11px] text-[#64748B]">JPG, PNG, or WEBP up to 5 MB</p>
            </div>
          )}
        </div>

        {fileError && (
          <div className="rounded-xl border border-[#FFE4E6] bg-[#FFE4E6]/50 px-3.5 py-2.5 text-xs font-medium text-[#BE123C]">
            {fileError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={uploading}
            leftIcon={<Camera className="h-4 w-4 text-[#635BFF]" />}
            onClick={() => fileInputRef.current?.click()}
          >
            {tempPreviewUrl ? 'Choose Different Image' : 'Choose Image'}
          </Button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={(e) => {
              if (e.target.files?.[0]) loadSelectedFile(e.target.files[0]);
              e.target.value = '';
            }}
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
          />
        </div>

        {tempPreviewUrl && (
          <div className="space-y-3 border-t border-[#E2E8F0] pt-3">
            <div className="flex items-center gap-3">
              <ZoomIn className="h-4 w-4 text-[#64748B] shrink-0" />
              <label htmlFor="avatar-zoom-range" className="text-xs font-medium text-[#64748B] w-10">
                Zoom
              </label>
              <input
                id="avatar-zoom-range"
                type="range"
                min={minZoom}
                max="3"
                step="0.05"
                disabled={uploading}
                value={zoom}
                onChange={(e) => setZoom(parseFloat(e.target.value))}
                className="w-full accent-[#635BFF] cursor-pointer"
              />
              <span className="text-xs font-mono text-[#64748B] w-10 text-right">
                {zoom.toFixed(1)}x
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#64748B] flex items-center gap-1.5">
                <RotateCw className="h-4 w-4" /> Orientation
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  disabled={uploading}
                  onClick={() => setRotation((r) => (r - 90 + 360) % 360)}
                >
                  -90°
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  disabled={uploading}
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                >
                  +90°
                </Button>
              </div>
            </div>
          </div>
        )}

        {uploading && (
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-xs font-medium text-[#64748B]">
              <span>Uploading photo...</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#F1F5F9] overflow-hidden">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-[#635BFF] to-[#8B5CF6]"
                initial={{ width: 0 }}
                animate={{ width: `${uploadProgress}%` }}
                transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.2 }}
              />
            </div>
          </div>
        )}

        <div className="pt-3 border-t border-[#E2E8F0] flex justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={uploading}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={!tempFile || uploading}
            loading={uploading}
            leftIcon={!uploading ? <CheckCircle2 className="h-4 w-4" /> : undefined}
            onClick={handleUploadCroppedPhoto}
          >
            Save Photo
          </Button>
        </div>
      </div>
    </Modal>
  );
};
