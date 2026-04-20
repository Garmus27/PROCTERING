import { useEffect } from 'react'
import type { UseCameraReturn } from '@/shared/hooks/useCamera'

interface CameraFeedProps {
  camera: UseCameraReturn
}

export function CameraFeed({ camera }: CameraFeedProps) {
  const { stream, videoRef, isReady } = camera

  useEffect(() => {
    const video = videoRef.current
    if (video && stream) {
      video.srcObject = stream
    }
  }, [stream, videoRef])

  if (!isReady && !stream) {
    return (
      <div className="flex h-20 w-24 items-center justify-center rounded-lg bg-gray-800 text-xs text-gray-400">
        Sin cámara
      </div>
    )
  }

  return (
    <div className="relative overflow-hidden rounded-lg shadow-lg">
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        className="h-20 w-24 object-cover"
      />
      <div className="absolute bottom-1 left-1 flex items-center gap-1">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" />
        <span className="text-xs font-medium text-white drop-shadow">EN VIVO</span>
      </div>
    </div>
  )
}
