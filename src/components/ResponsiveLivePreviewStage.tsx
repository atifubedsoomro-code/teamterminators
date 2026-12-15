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
  const [isMobileScreen, setIsMobileScreen] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 1023px)').matches : false,
  );
  const [mobilePane, setMobilePane] = useState<'mobile' | 'desktop'>('mobile');
  const [zoom, setZoom] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches ? 45 : 100,
  );
  const [showMobile, setShowMobile] = useState(true);
  const desktopContainerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(860);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const sync = () => setIsMobileScreen(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    setZoom(isMobileScreen ? 45 : 100);
  }, [liveUrl, isMobileScreen]);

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
  }, [showMobile, mobilePane, isMobileScreen]);

  const scale = zoom / 100;
  const virtualDesktopWidth = Math.round(containerWidth / scale);
  const mobileScale = 244 / 390;

  const showDesktopFrame = !isMobileScreen || mobilePane === 'desktop';
  const showPhoneFrame = isMobileScreen ? mobilePane === 'mobile' : showMobile;

  return (
    <div className="space-y-3">
      {/* Responsiveness Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#263552] bg-[#0D1526] px-3 py-2.5 sm:px-4">
        {/* Mobile Viewport Switcher (Phone vs Scaled Desktop) */}
        {isMobileScreen && (
          <div className="inline-flex w-full gap-1 rounded-lg border border-white/[0.1] bg-[#070C17] p-1 sm:w-auto">
            <button
              type="button"
              onClick={() => setMobilePane('mobile')}
              className={`cyber-tab flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold ${
                mobilePane === 'mobile'
                  ? 'bg-gradient-to-r from-[#38BDF8] to-[#818CF8] text-[#050811]'
                  : 'text-[#CBD5E1] hover:text-white'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              Phone View
            </button>
            <button
              type="button"
              onClick={() => setMobilePane('desktop')}
              className={`cyber-tab flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold ${
                mobilePane === 'desktop'
                  ? 'bg-gradient-to-r from-[#38BDF8] to-[#818CF8] text-[#050811]'
                  : 'text-[#CBD5E1] hover:text-white'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              Desktop View
            </button>
          </div>
        )}

        {(!isMobileScreen || mobilePane === 'desktop') && (
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="hidden items-center gap-1.5 text-xs font-medium text-[#CBD5E1] sm:inline-flex">
              <Monitor className="h-3.5 w-3.5 text-[#00F0FF]" />
              Zoom
            </span>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(35, z - 10))}
                aria-label="Zoom out viewport"
                className="cyber-icon-btn inline-flex h-8 w-8 items-center justify-center text-[#CBD5E1] sm:h-7 sm:w-7"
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
                className="h-1.5 w-24 cursor-pointer accent-[#00F0FF] sm:w-36"
              />
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(140, z + 10))}
                aria-label="Zoom in viewport"
                className="cyber-icon-btn inline-flex h-8 w-8 items-center justify-center text-[#CBD5E1] sm:h-7 sm:w-7"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              <span className="min-w-[42px] font-mono text-xs font-semibold text-[#00F0FF]">
                {zoom}%
              </span>
              {zoom !== (isMobileScreen ? 45 : 100) && (
                <button
                  type="button"
                  onClick={() => setZoom(isMobileScreen ? 45 : 100)}
                  title="Reset zoom"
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
        )}

        {!isMobileScreen && (
          <button
            type="button"
            onClick={() => setShowMobile((prev) => !prev)}
            className={`cyber-tab inline-flex items-center gap-1.5 border px-3 py-1.5 text-xs font-semibold ${
              showMobile
                ? 'border-[#00F0FF] bg-[#00F0FF]/12 text-[#00F0FF]'
                : 'border-[#2A3B5E] bg-[#131E34] text-[#CBD5E1] hover:border-[#3E5685]'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            {showMobile ? 'Mobile View On' : 'Show Mobile View'}
          </button>
        )}
      </div>

      {/* Main Desktop + Side-by-Side Mobile Phone Live Stage */}
      <div
        className={`grid gap-4 ${
          !isMobileScreen && showMobile ? 'grid-cols-1 lg:grid-cols-[minmax(0,1fr)_272px]' : 'grid-cols-1'
        }`}
      >
        {/* Desktop Browser Viewport */}
        {showDesktopFrame && (
          <div className="flex flex-col overflow-hidden rounded-xl border border-[#2A3B5E] bg-[#0B1220]">
            <div className="flex items-center justify-between gap-2 border-b border-[#22304B] bg-[#10192D] px-3.5 py-2 text-[11px] text-[#94A3B8]">
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[#475569]" />
                <span className="h-2 w-2 rounded-full bg-[#475569]" />
                <span className="h-2 w-2 rounded-full bg-[#475569]" />
                <span className="ml-2 font-mono text-[#CBD5E1]">
                  Desktop ({virtualDesktopWidth}px)
                </span>
              </div>
              <span className="truncate font-mono text-[11px] text-[#64748B]">{liveUrl}</span>
            </div>

            <div
              ref={desktopContainerRef}
              className="relative h-[340px] w-full overflow-hidden bg-[#090F1B] sm:h-[480px]"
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
        )}

        {/* Mobile Phone Viewport (390px virtual width) */}
        {showPhoneFrame && (
          <div className="mx-auto flex w-full max-w-[272px] flex-col items-center justify-center rounded-xl border border-[#263552] bg-[#0D1526] p-3">
            <div className="mb-2 flex w-full items-center justify-between px-1 text-[11px] text-[#94A3B8]">
              <span className="inline-flex items-center gap-1 font-medium text-[#CBD5E1]">
                <Smartphone className="h-3 w-3 text-[#00F0FF]" />
                Mobile
              </span>
              <span className="font-mono">390 × 760</span>
            </div>

            <div className="relative rounded-[26px] border-[3px] border-[#33466B] bg-[#080D18] p-2 shadow-xl">
              <div className="mx-auto mb-1.5 h-1.5 w-14 rounded-full bg-[#243452]" />

              <div className="relative h-[410px] w-[244px] overflow-hidden rounded-[18px] bg-[#060A12] sm:h-[440px]">
                <div
                  style={{
                    width: '390px',
                    height: `${Math.round((isMobileScreen ? 410 : 440) / mobileScale)}px`,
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

              <div className="mx-auto mt-1.5 h-1 w-16 rounded-full bg-[#33466B]" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
