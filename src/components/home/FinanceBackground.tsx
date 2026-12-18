// Abstract chart geometry, not prices, forecasts or learner performance data.
const CURVES = [
  "M-80 570 C80 570 110 465 240 485 S400 400 500 420 S610 280 720 310 S850 200 950 225 S1100 95 1300 100",
  "M-80 630 C100 630 110 545 240 565 S400 465 500 495 S640 365 720 390 S860 275 950 295 S1120 170 1300 185",
  "M-80 690 C90 690 130 635 240 645 S395 550 500 575 S630 455 720 480 S860 375 950 385 S1120 260 1300 280",
];

export default function FinanceBackground() {
  return (
    <div className="finance-background" aria-hidden="true">
      <svg viewBox="0 0 1200 720" preserveAspectRatio="xMidYMid slice" fill="none" focusable="false">
        <g className="finance-guides" stroke="currentColor" strokeWidth="1">
          {[160, 340, 520, 700, 880, 1060].map((x) => (
            <path key={x} d={`M${x} 70V720`} />
          ))}
          {[180, 360, 540, 720].map((y) => <path key={y} d={`M0 ${y}H1200`} />)}
        </g>
        {CURVES.map((d, index) => (
          <g key={d} className={index === 0 ? "finance-curve-primary" : "finance-curve-secondary"}>
            <path d={d} stroke="currentColor" strokeWidth={index === 0 ? 2 : 1} />
            <path
              d={d}
              pathLength="1000"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              className="finance-current"
              style={{ animationDelay: `${index * -5}s` }}
            />
          </g>
        ))}
      </svg>
    </div>
  );
}