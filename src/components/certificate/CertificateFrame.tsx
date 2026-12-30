import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { CERTIFICATE_HEIGHT, CERTIFICATE_WIDTH } from "@/lib/certificate";
import "./certificate.css";

/** Scales the fixed A4 canvas uniformly to the available width. */
const CertificateFrame = ({ children }: { children: ReactNode }) => {
  const frameRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const update = () => {
      const width = frame.clientWidth;
      setScale(width > 0 ? width / CERTIFICATE_WIDTH : 1);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={frameRef}
      className="fx-cert-frame"
      style={{ aspectRatio: `${CERTIFICATE_WIDTH} / ${CERTIFICATE_HEIGHT}` }}
    >
      <div
        className="fx-cert-frame-inner"
        style={{
          width: CERTIFICATE_WIDTH,
          height: CERTIFICATE_HEIGHT,
          transform: `scale(${scale})`,
        }}
      >
        {children}
      </div>
    </div>
  );
};

export default CertificateFrame;
