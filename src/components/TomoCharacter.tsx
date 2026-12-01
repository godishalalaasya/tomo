import type { CharacterMood } from "../character/types";

export function TomoCharacter({
  className = "",
  mood = "idle",
}: {
  className?: string;
  mood?: CharacterMood;
}) {
  return (
    <div className={`tomo-character ${className}`.trim()} data-mood={mood}>
      <svg
        className="tomo-character__art"
        viewBox="0 0 420 500"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Tomo, an original boar-masked study warrior"
      >
        <defs>
          <radialGradient id="tomo-aura" cx="50%" cy="42%" r="55%">
            <stop offset="0%" stopColor="#f07a3e" stopOpacity="0.22" />
            <stop offset="58%" stopColor="#a8431f" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#0b0e14" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="tomo-mask" x1="110" y1="60" x2="310" y2="320">
            <stop offset="0%" stopColor="#fbf4e4" />
            <stop offset="55%" stopColor="#e8d8ba" />
            <stop offset="100%" stopColor="#cdb692" />
          </linearGradient>
          <linearGradient id="tomo-haori" x1="120" y1="350" x2="300" y2="500">
            <stop offset="0%" stopColor="#202b43" />
            <stop offset="100%" stopColor="#101622" />
          </linearGradient>
          <pattern
            id="tomo-weave"
            width="34"
            height="34"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(30)"
          >
            <path
              d="M0 17L17 0L34 17L17 34Z"
              stroke="#d8b26a"
              strokeOpacity="0.24"
              strokeWidth="1"
            />
            <path
              d="M17 0V34M0 17H34"
              stroke="#d8b26a"
              strokeOpacity="0.1"
              strokeWidth="1"
            />
          </pattern>
        </defs>

        <circle cx="210" cy="210" r="172" fill="url(#tomo-aura)" />
        <circle
          cx="210"
          cy="210"
          r="158"
          stroke="#f07a3e"
          strokeOpacity="0.26"
          strokeWidth="1.5"
          strokeDasharray="2 12"
        />
        <circle
          cx="210"
          cy="210"
          r="138"
          stroke="#d8b26a"
          strokeOpacity="0.14"
          strokeWidth="1"
        />

        {/* body */}
        <path
          d="M118 500C116 412 150 356 210 356C270 356 304 412 302 500Z"
          fill="url(#tomo-haori)"
          stroke="#2b3650"
          strokeWidth="4"
        />
        <path
          d="M118 500C116 412 150 356 210 356C270 356 304 412 302 500Z"
          fill="url(#tomo-weave)"
          opacity="0.55"
        />
        <path
          d="M118 424C92 438 82 474 90 500H132C128 468 136 442 152 428Z"
          fill="#151d2c"
          stroke="#2b3650"
          strokeWidth="4"
        />
        <path
          d="M302 424C328 438 338 474 330 500H288C292 468 284 442 268 428Z"
          fill="#151d2c"
          stroke="#2b3650"
          strokeWidth="4"
        />
        <path
          d="M172 362L210 414L248 362L238 500H182Z"
          fill="#0b1019"
          stroke="#2b3650"
          strokeWidth="3"
        />
        <path
          d="M152 366L210 438L186 500H136Z"
          fill="#222e47"
          stroke="#33405c"
          strokeWidth="3"
        />
        <path
          d="M268 366L210 438L234 500H284Z"
          fill="#222e47"
          stroke="#33405c"
          strokeWidth="3"
        />
        <path
          d="M158 360L210 424L262 360"
          stroke="#f2e8d5"
          strokeOpacity="0.7"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M136 474H284L290 500H130Z"
          fill="#a8431f"
          stroke="#d4572b"
          strokeWidth="2"
        />
        <path d="M138 481H282" stroke="#d8b26a" strokeOpacity="0.6" strokeWidth="2" />
        <path
          d="M210 446L220 462L210 478L200 462Z"
          fill="#f07a3e"
          opacity="0.9"
        />

        {/* mane */}
        <path
          d="M210 34L244 20L248 54L284 42L280 78L318 72L306 106L344 112L322 142L354 158L326 184L348 212L316 230L330 266L294 272L292 308L258 300L246 336L210 314L174 336L162 300L128 308L126 272L90 266L104 230L72 212L94 184L66 158L98 142L76 112L114 106L102 72L140 78L136 42L172 54L176 20Z"
          fill="#1a2233"
          stroke="#0b0e14"
          strokeWidth="5"
          strokeLinejoin="round"
        />

        {/* ears */}
        <path
          d="M116 102C92 82 82 50 98 34C122 42 142 64 150 92Z"
          fill="url(#tomo-mask)"
          stroke="#c9b48e"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="M120 92C104 78 98 58 106 48C122 58 134 72 140 88Z"
          fill="#1b2436"
          opacity="0.7"
        />
        <path
          d="M304 102C328 82 338 50 322 34C298 42 278 64 270 92Z"
          fill="url(#tomo-mask)"
          stroke="#c9b48e"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="M300 92C316 78 322 58 314 48C298 58 286 72 280 88Z"
          fill="#1b2436"
          opacity="0.7"
        />

        {/* mask */}
        <path
          d="M210 58C282 58 330 104 330 174C330 226 302 262 268 280L254 326L210 302L166 326L152 280C118 262 90 226 90 174C90 104 138 58 210 58Z"
          fill="url(#tomo-mask)"
          stroke="#c9b48e"
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <path
          d="M210 66C274 66 320 106 322 164"
          stroke="#fff8ea"
          strokeOpacity="0.55"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M104 196L142 208L138 222L100 210Z"
          fill="#f07a3e"
          opacity="0.88"
        />
        <path
          d="M316 196L278 208L282 222L320 210Z"
          fill="#f07a3e"
          opacity="0.88"
        />
        <path
          d="M210 92L198 120L210 134L222 120Z"
          fill="#f07a3e"
          opacity="0.9"
        />
        <path
          d="M252 112L242 134L250 148L240 166"
          stroke="#b49b72"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.75"
        />

        {/* eye sockets */}
        <path
          d="M126 168C132 146 168 140 184 162C196 178 190 202 170 210C148 218 120 194 126 168Z"
          fill="#0b0e14"
        />
        <path
          d="M294 168C288 146 252 140 236 162C224 178 230 202 250 210C272 218 300 194 294 168Z"
          fill="#0b0e14"
        />
        <path
          d="M122 150Q150 136 182 150"
          stroke="#b49b72"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d="M298 150Q270 136 238 150"
          stroke="#b49b72"
          strokeWidth="5"
          strokeLinecap="round"
        />

        {/* eyes */}
        <g className="boar-eye__iris">
          <ellipse className="boar-eye__glow" cx="156" cy="178" rx="15" ry="10.5" fill="#4ec9b0" />
          <ellipse cx="156" cy="178" rx="6" ry="8.5" fill="#071016" />
          <circle cx="152" cy="174" r="2.4" fill="#f2e8d5" />
        </g>
        <g className="boar-eye__iris">
          <ellipse className="boar-eye__glow" cx="264" cy="178" rx="15" ry="10.5" fill="#4ec9b0" />
          <ellipse cx="264" cy="178" rx="6" ry="8.5" fill="#071016" />
          <circle cx="260" cy="174" r="2.4" fill="#f2e8d5" />
        </g>

        {/* snout */}
        <ellipse
          cx="210"
          cy="264"
          rx="46"
          ry="33"
          fill="#e8d7b8"
          stroke="#c9b48e"
          strokeWidth="4"
        />
        <ellipse cx="210" cy="258" rx="31" ry="18" fill="#1b2436" />
        <ellipse cx="197" cy="258" rx="6" ry="9" fill="#05080d" />
        <ellipse cx="223" cy="258" rx="6" ry="9" fill="#05080d" />
        <path
          d="M188 282Q210 294 232 282"
          stroke="#a8431f"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* tusks */}
        <path
          d="M164 282C140 282 120 266 116 242C136 246 154 258 168 272Z"
          fill="#fbf3e3"
          stroke="#c9b48e"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M256 282C280 282 300 266 304 242C284 246 266 258 252 272Z"
          fill="#fbf3e3"
          stroke="#c9b48e"
          strokeWidth="3"
          strokeLinejoin="round"
        />

        {/* static forest motes */}
        <circle cx="66" cy="292" r="3" fill="#f07a3e" opacity="0.5" />
        <circle cx="354" cy="118" r="2.5" fill="#d8b26a" opacity="0.55" />
        <circle cx="360" cy="328" r="2" fill="#4ec9b0" opacity="0.4" />
        <path
          d="M62 156C72 146 82 146 88 150C78 160 70 164 62 156Z"
          fill="#4ec9b0"
          opacity="0.35"
        />
        <path
          d="M342 272C332 264 324 266 318 272C328 280 336 282 342 272Z"
          fill="#f07a3e"
          opacity="0.3"
        />
      </svg>
    </div>
  );
}

