import { Muxer as Mp4Muxer, ArrayBufferTarget as Mp4BufferTarget } from 'mp4-muxer';
import { Muxer as WebmMuxer, ArrayBufferTarget as WebmBufferTarget } from 'webm-muxer';

/**
 * Probes WebCodecs VideoEncoder for the best hardware/software codec configuration
 * supporting exact target dimensions and framerate, preferring MP4 (H.264) then WebM (VP9/VP8).
 */
async function selectBestEncoderConfig(width, height, fps, bitrate) {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') {
    throw new Error('Tu navegador no soporta WebCodecs (VideoEncoder) para renderizado offline.');
  }

  const mp4Codecs = [
    'avc1.640034', // H.264 High L5.2 (4K60)
    'avc1.640033', // H.264 High L5.1 (4K30 / 1440p60)
    'avc1.640032', // H.264 High L5.0
    'avc1.4d0033', // H.264 Main L5.1
    'avc1.4d002a', // H.264 Main L4.2 (1080p60)
    'avc1.42002a', // H.264 Baseline L4.2
  ];

  for (const codec of mp4Codecs) {
    try {
      const support = await VideoEncoder.isConfigSupported({
        codec,
        width,
        height,
        bitrate,
        framerate: fps,
        latencyMode: 'quality',
      });
      if (support && support.supported) {
        return { container: 'mp4', muxerCodec: 'avc', ext: 'mp4', mime: 'video/mp4', config: support.config };
      }
    } catch {
      // Try next profile
    }
  }

  const webmCodecs = ['vp09.00.41.08', 'vp09.00.31.08', 'vp8'];
  for (const codec of webmCodecs) {
    try {
      const support = await VideoEncoder.isConfigSupported({
        codec,
        width,
        height,
        bitrate,
        framerate: fps,
        latencyMode: 'quality',
      });
      if (support && support.supported) {
        const muxerCodec = codec.startsWith('vp09') ? 'V_VP9' : 'V_VP8';
        return { container: 'webm', muxerCodec, ext: 'webm', mime: 'video/webm', config: support.config };
      }
    } catch {
      // Try next profile
    }
  }

  throw new Error(`No hay codec de video compatible para ${width}×${height} a ${fps} FPS.`);
}

/**
 * Renders an exact frame-by-frame sequence offline using WebCodecs VideoEncoder,
 * muxes chunks into MP4/WebM only after 100% of frames finish rendering, and exports the Blob.
 */
export async function renderOfflineVideo({
  canvas,
  width,
  height,
  fps = 60,
  durationSec = 8,
  bitrate = 18_000_000,
  stepFrame,
  renderFrame,
  onProgress,
  signal,
}) {
  const totalFrames = Math.max(1, Math.round(durationSec * fps));
  const chosen = await selectBestEncoderConfig(width, height, fps, bitrate);

  let muxer;
  let target;
  if (chosen.container === 'mp4') {
    target = new Mp4BufferTarget();
    muxer = new Mp4Muxer({
      target,
      video: {
        codec: chosen.muxerCodec,
        width,
        height,
      },
      fastStart: 'in-memory',
      firstTimestampBehavior: 'offset',
    });
  } else {
    target = new WebmBufferTarget();
    muxer = new WebmMuxer({
      target,
      video: {
        codec: chosen.muxerCodec,
        width,
        height,
        frameRate: fps,
      },
      firstTimestampBehavior: 'offset',
    });
  }

  let encoderError = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (err) => {
      encoderError = err;
    },
  });
  encoder.configure(chosen.config);

  const dt = 1 / fps;
  const frameDurationUs = Math.round(1_000_000 / fps);
  const startWall = performance.now();

  try {
    for (let i = 0; i < totalFrames; i++) {
      if (signal && signal.aborted) {
        throw new DOMException('Render cancelado por el usuario', 'AbortError');
      }
      if (encoderError) throw encoderError;

      // Apply encoder backpressure so high-res 2K/4K buffers never overflow GPU memory
      while (encoder.encodeQueueSize > 4) {
        if (signal && signal.aborted) {
          throw new DOMException('Render cancelado por el usuario', 'AbortError');
        }
        await new Promise((r) => setTimeout(r, 4));
      }

      stepFrame(dt, i, totalFrames);
      renderFrame();

      // Capture frame synchronously right after WebGL render before canvas swap/clear
      const timestampUs = Math.round((i * 1_000_000) / fps);
      const frame = new VideoFrame(canvas, {
        timestamp: timestampUs,
        duration: frameDurationUs,
      });

      const isKeyFrame = i === 0 || i % (fps * 2) === 0;
      encoder.encode(frame, { keyFrame: isKeyFrame });
      frame.close();

      if (onProgress) {
        const elapsedWall = (performance.now() - startWall) / 1000;
        const pct = ((i + 1) / totalFrames) * 100;
        onProgress({
          frame: i + 1,
          totalFrames,
          percent: pct,
          elapsedSec: elapsedWall,
          ext: chosen.ext,
          phase: 'rendering',
        });
      }

      // Yield periodically so progress UI repaints smoothly and Cancel remains responsive
      await new Promise((r) => setTimeout(r, 0));
    }

    if (onProgress) {
      onProgress({
        frame: totalFrames,
        totalFrames,
        percent: 100,
        elapsedSec: (performance.now() - startWall) / 1000,
        ext: chosen.ext,
        phase: 'muxing',
      });
    }

    await encoder.flush();
    if (encoderError) throw encoderError;
    encoder.close();
    muxer.finalize();

    const blob = new Blob([target.buffer], { type: chosen.mime });
    return {
      blob,
      ext: chosen.ext,
      totalFrames,
      width,
      height,
      fps,
    };
  } catch (err) {
    try {
      if (encoder.state !== 'closed') encoder.close();
    } catch {
      // Ignore cleanup errors
    }
    throw err;
  }
}
