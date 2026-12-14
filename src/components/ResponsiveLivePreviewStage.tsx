import { useEffect, useRef, useState } from 'react';
import { Monitor, RotateCcw, Smartphone, ZoomIn, ZoomOut } from 'lucide-react';

interface ResponsiveLivePreviewStageProps {
  liveUrl: string;
  title: string;
}

export function ResponsiveLivePreviewStage({
  liveUrl,
  title,
}: ResponsiveLivePreviewStageProps) {
  const [zoom, setZoom] = useState(100);
  const [showMobile, setShowMobile] = useState(true);
  const desktopContainerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(860);

  useEffect(() => {
    setZoom(100);
  }, [liveUrl]);

  useEffect(() => {
    const el = desktopContainerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;
      if (width && width > 0) {
        setContainerWidth(width);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [showMobile]);

  const scale = zoom / 100;
  const virtualDesktopWidth = Math.round(containerWidth / scale);
  const mobileScale = 244 / 390;

  return (
    <div className="space-y-3">
      {/* Responsiveness Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#263552] bg-[#0D1526] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#CBD5E1]">
            <Monitor className="h-3.5 w-3.5 text-[#00F0FF]" />
            Zoom / Viewport Ratio
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(35, z - 10))}
              aria-label="Zoom out viewport"
              className="cyber-icon-btn inline-flex h-7 w-7 items-center justify-center text-[#CBD5E1]"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <input
              type="range"
              min={35}
              max={140}
              step={5}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              aria-label="Desktop preview zoom percentage"
              className="h-1.5 w-28 cursor-pointer accent-[#00F0FF] sm:w-36"
            />
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(140, z + 10))}
              aria-label="Zoom in viewport"
              className="cyber-icon-btn inline-flex h-7 w-7 items-center justify-center text-[#CBD5E1]"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[46px] font-mono text-xs font-semibold text-[#00F0FF]">
              {zoom}%
            </span>
            {zoom !== 100 && (
              <button
                type="button"
                onClick={() => setZoom(100)}
                title="Reset zoom to 100%"
                className="inline-flex items-center gap-1 rounded-md border border-[#2A3B5E] px-2 py-1 text-[11px] font-medium text-[#CBD5E1] transition-colors hover:border-[#00F0FF] hover:text-[#00F0FF]"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            )}
          </div>

          <span className="hidden font-mono text-[11px] text-[#94A3B8] sm:inline">
            Simulated {virtualDesktopWidth}px
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowMobile((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
            showMobile
              ? 'border-[#00F0FF] bg-[#00F0FF]/12 text-[#00F0FF]'
              : 'border-[#2A3B5E] bg-[#131E34] text-[#CBD5E1] hover:border-[#3E5685]'
          }`}
        >
          <Smartphone className="h-3.5 w-3.5" />
          {showMobile ? 'Mobile View On' : 'Show Mobile View'}
        </button>
      </div>

      {/* Main Desktop + Side-by-Side Mobile Phone Live Stage */}
      <div
        className={`grid gap-4 ${
          showMobile ? 'grid-cols-1 lg:grid-cols-[minmax(0,1fr)_272px]' : 'grid-cols-1'
        }`}
      >
        {/* Desktop Browser Viewport */}
        <div className="flex flex-col overflow-hidden rounded-xl border border-[#2A3B5E] bg-[#0B1220]">
          <div className="flex items-center justify-between border-b border-[#22304B] bg-[#10192D] px-3.5 py-2 text-[11px] text-[#94A3B8]">
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#475569]" />
              <span className="h-2 w-2 rounded-full bg-[#475569]" />
              <span className="h-2 w-2 rounded-full bg-[#475569]" />
              <span className="ml-2 font-mono text-[#CBD5E1]">Desktop ({virtualDesktopWidth}px)</span>
            </div>
            <span className="truncate font-mono text-[11px] text-[#64748B]">{liveUrl}</span>
          </div>

          <div
            ref={desktopContainerRef}
            className="relative h-[380px] w-full overflow-hidden bg-[#090F1B] sm:h-[480px]"
          >
            <div
              style={{
                width: `${(100 / scale).toFixed(3)}%`,
                height: `${(100 / scale).toFixed(3)}%`,
                transform: `scale(${scale})`,
                transformOrigin: 'top left',
              }}
            >
              <iframe
                src={liveUrl}
                title={`Desktop live preview of ${title}`}
                sandbox="allow-scripts allow-same-origin allow-forms"
                className="h-full w-full border-0"
              />
            </div>
          </div>
        </div>

        {/* Side-by-Side Mobile Phone Viewport (390px virtual width) */}
        {showMobile && (
          <div className="mx-auto flex w-[272px] flex-col items-center justify-center rounded-xl border border-[#263552] bg-[#0D1526] p-3">
            <div className="mb-2 flex w-full items-center justify-between px-1 text-[11px] text-[#94A3B8]">
              <span className="inline-flex items-center gap-1 font-medium text-[#CBD5E1]">
                <Smartphone className="h-3 w-3 text-[#00F0FF]" />
                Mobile
              </span>
              <span className="font-mono">390 × 760</span>
            </div>

            <div className="relative rounded-[26px] border-[3px] border-[#33466B] bg-[#080D18] p-2 shadow-xl">
              {/* Top Earpiece Notch */}
              <div className="mx-auto mb-1.5 h-1.5 w-14 rounded-full bg-[#243452]" />

              <div className="relative h-[440px] w-[244px] overflow-hidden rounded-[18px] bg-[#060A12]">
                <div
                  style={{
                    width: '390px',
                    height: `${Math.round(440 / mobileScale)}px`,
                    transform: `scale(${mobileScale})`,
                    transformOrigin: 'top left',
                  }}
                >
                  <iframe
                    src={liveUrl}
                    title={`Mobile live preview of ${title}`}
                    sandbox="allow-scripts allow-same-origin allow-forms"
                    className="h-full w-full border-0"
                  />
                </div>
              </div>

              {/* Bottom Gesture Indicator */}
              <div className="mx-auto mt-1.5 h-1 w-16 rounded-full bg-[#33466B]" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
