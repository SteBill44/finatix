import { forwardRef, useId, useLayoutEffect, useRef } from "react";
import QRCode from "react-qr-code";
import { formatLongDate } from "@/lib/formatDate";
import {
  CERTIFICATE_DISCLAIMER,
  CERTIFICATE_HEIGHT,
  CERTIFICATE_PASSED_LINE,
  CERTIFICATE_WIDTH,
  certificateVerifyUrl,
  formatCertificateCourseTitle,
} from "@/lib/certificate";
import { fitCertificateText, splitCertificateWords } from "@/lib/certificateFit";
import "./certificate.css";

export interface CertificateTemplateProps {
  studentName: string;
  courseName: string;
  certificateNumber: string;
  issuedAt: string | Date;
  passedFinalExam?: boolean;
  courseSlug?: string | null;
  className?: string;
  /**
   * Kept so existing callers can pass "embed". Both variants use the same
   * fixed A4 canvas; the surrounding frame scales it uniformly.
   */
  variant?: "standard" | "embed";
}

const WordLine = ({ text }: { text: string }) => (
  <>
    {splitCertificateWords(text).map((word, index) => (
      <span key={`${word}-${index}`}>
        {index > 0 ? " " : null}
        <span className="fx-cert-word">{word}</span>
      </span>
    ))}
  </>
);

const CertificateTemplate = forwardRef<HTMLDivElement, CertificateTemplateProps>(
  (
    {
      studentName,
      courseName,
      certificateNumber,
      issuedAt,
      passedFinalExam = false,
      courseSlug,
      className = "",
    },
    ref,
  ) => {
    const innerRef = useRef<HTMLDivElement | null>(null);
    const clipId = useId().replace(/:/g, "");
    const formattedDate = formatLongDate(issuedAt);
    const courseTitle = formatCertificateCourseTitle(courseName, courseSlug);
    const verificationUrl = certificateVerifyUrl(certificateNumber);

    const setRefs = (node: HTMLDivElement | null) => {
      innerRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    };

    useLayoutEffect(() => {
      const root = innerRef.current;
      if (!root) return;
      let cancelled = false;
      const run = () => {
        if (!cancelled) fitCertificateText(root);
      };
      run();
      void document.fonts?.ready.then(run);
      return () => {
        cancelled = true;
      };
    }, [studentName, courseTitle, passedFinalExam]);

    return (
      <div
        ref={setRefs}
        className={`fx-cert ${className}`.trim()}
        style={{ width: CERTIFICATE_WIDTH, height: CERTIFICATE_HEIGHT }}
        data-certificate-canvas
      >
        <div className="fx-cert-abs fx-cert-side" />
        <div className="fx-cert-abs fx-cert-side-accent" />
        <svg className="fx-cert-art" viewBox="0 0 450 1050" aria-hidden="true">
          <defs>
            <clipPath id={`fx-cert-clip-${clipId}`}>
              <rect x="0" y="0" width="450" height="1050" />
            </clipPath>
          </defs>
          <g clipPath={`url(#fx-cert-clip-${clipId})`}>
            <polygon
              points="187.00,446.20 263.00,446.20 293.40,507.00 263.00,567.80 187.00,567.80 156.60,507.00"
              fill="none"
              stroke="hsl(20 98% 50%)"
              strokeWidth="2"
            />
            <polygon
              points="195.00,459.00 255.00,459.00 279.00,507.00 255.00,555.00 195.00,555.00 171.00,507.00"
              fill="none"
              stroke="hsl(30 20% 96% / 0.22)"
              strokeWidth="1.3"
            />
            <polygon
              points="203.00,471.80 247.00,471.80 264.60,507.00 247.00,542.20 203.00,542.20 185.40,507.00"
              fill="none"
              stroke="hsl(30 20% 96% / 0.22)"
              strokeWidth="1.3"
            />
            <path
              d="M206 507 L219 520 L245 493"
              fill="none"
              stroke="hsl(30 20% 96%)"
              strokeWidth="5"
              strokeLinecap="square"
              strokeLinejoin="miter"
            />
            <path d="M50 507 H130 M320 507 H400" stroke="hsl(30 20% 96% / 0.2)" strokeWidth="1.3" />
          </g>
        </svg>

        <div className="fx-cert-abs fx-cert-logo" style={{ top: 65, left: 47 }}>
          <svg className="fx-cert-logo-icon" viewBox="0 0 100 100" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id={`fx-cert-logo-${clipId}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="hsl(20 98% 50%)" />
                <stop offset="100%" stopColor="hsl(20 98% 50%)" stopOpacity="0.85" />
              </linearGradient>
            </defs>
            <path d="M25 10 L75 10 L95 50 L75 90 L25 90 L5 50 Z" fill={`url(#fx-cert-logo-${clipId})`} />
            <g fill="#ffffff">
              <rect x="32" y="28" width="12" height="44" />
              <rect x="44" y="28" width="26" height="10" />
              <rect x="44" y="46" width="18" height="10" />
            </g>
          </svg>
          <span>
            <span>Fin</span>
            <span className="fx-cert-atix">atix</span>
          </span>
        </div>

        <div className="fx-cert-abs fx-cert-eyebrow" style={{ top: 193, left: 50, width: 350 }}>
          Course completion record
        </div>
        <h1 className="fx-cert-abs fx-cert-side-title" style={{ top: 222, left: 48, width: 365 }}>
          Finatix
          <br />
          Certificate
          <br />
          <span>of Completion</span>
        </h1>

        <div className="fx-cert-abs fx-cert-verify">
          <a className="fx-cert-qr" href={verificationUrl} aria-label="Verify this certificate">
            <QRCode value={verificationUrl} size={166} level="M" fgColor="hsl(20 10% 10%)" bgColor="#ffffff" />
          </a>
          <div>
            <div className="fx-cert-scan">Scan to Verify</div>
            <div className="fx-cert-verify-url">finatix.io</div>
          </div>
        </div>

        <div className="fx-cert-abs fx-cert-rule fx-cert-rule-dark" style={{ top: 815, left: 50, width: 350 }} />
        <div className="fx-cert-abs" style={{ top: 837, left: 50, width: 350 }}>
          <div className="fx-cert-label">Date of Issue</div>
          <div className="fx-cert-value">{formattedDate}</div>
        </div>
        <div className="fx-cert-abs fx-cert-number" style={{ top: 920, left: 50, width: 350 }}>
          <div className="fx-cert-label">Certificate No.</div>
          <div className="fx-cert-value">{certificateNumber}</div>
        </div>

        <div className="fx-cert-abs fx-cert-flow">
          <div className="fx-cert-lead">This is to certify that</div>
          <div className="fx-cert-fitbox fx-cert-student" data-height="238">
            <div className="fx-cert-fit" data-max="100" data-min="46" style={{ fontSize: 100 }}>
              <WordLine text={studentName} />
            </div>
          </div>
          <div className="fx-cert-rule fx-cert-rule-accent fx-cert-divider" />
          <div className="fx-cert-lead">has successfully completed the course</div>
          <div className="fx-cert-fitbox fx-cert-course" data-height="150">
            <div className="fx-cert-fit" data-max="49" data-min="30" style={{ fontSize: 49 }}>
              <WordLine text={courseTitle} />
            </div>
          </div>
          {passedFinalExam ? <div className="fx-cert-passed">{CERTIFICATE_PASSED_LINE}</div> : null}
        </div>

        <div
          className="fx-cert-abs fx-cert-rule"
          style={{ top: 873, left: 525, right: 75 }}
        />
        <p className="fx-cert-abs fx-cert-disclaimer" style={{ top: 899, left: 525, right: 75 }}>
          {CERTIFICATE_DISCLAIMER}
        </p>
      </div>
    );
  },
);

CertificateTemplate.displayName = "CertificateTemplate";

export default CertificateTemplate;
