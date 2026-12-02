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
        aria-label="Tomo, an original fluffy boar-masked study warrior"
      >
        <defs>
          <radialGradient id="tomo-aura" cx="50%" cy="40%" r="55%">
            <stop offset="0%" stopColor="var(--tomo-aura, #f07a3e)" stopOpacity="0.14" />
            <stop offset="58%" stopColor="var(--tomo-aura-deep, #a8431f)" stopOpacity="0.05" />
            <stop offset="100%" stopColor="#0b0e14" stopOpacity="0" />
          </radialGradient>
          <linearGradient
            id="tomo-fur"
            gradientUnits="userSpaceOnUse"
            x1="120"
            y1="80"
            x2="300"
            y2="330"
          >
            <stop offset="0%" stopColor="#a2a9b0" />
            <stop offset="45%" stopColor="#848c93" />
            <stop offset="100%" stopColor="#61686f" />
          </linearGradient>
          <linearGradient
            id="tomo-fur-dark"
            gradientUnits="userSpaceOnUse"
            x1="120"
            y1="140"
            x2="300"
            y2="390"
          >
            <stop offset="0%" stopColor="#626970" />
            <stop offset="100%" stopColor="#3c4147" />
          </linearGradient>
          <linearGradient
            id="tomo-fur-light"
            gradientUnits="userSpaceOnUse"
            x1="150"
            y1="70"
            x2="270"
            y2="240"
          >
            <stop offset="0%" stopColor="#c0c6cb" />
            <stop offset="100%" stopColor="#969da4" />
          </linearGradient>
          <linearGradient
            id="tomo-snout"
            gradientUnits="userSpaceOnUse"
            x1="170"
            y1="238"
            x2="252"
            y2="304"
          >
            <stop offset="0%" stopColor="#f0b8af" />
            <stop offset="55%" stopColor="#dfa19a" />
            <stop offset="100%" stopColor="#c88280" />
          </linearGradient>
          <radialGradient id="tomo-iris" cx="38%" cy="32%" r="72%">
            <stop offset="0%" stopColor="#7cf0dd" />
            <stop offset="45%" stopColor="#3fc9b4" />
            <stop offset="100%" stopColor="#176f68" />
          </radialGradient>
          <linearGradient
            id="tomo-tusk"
            gradientUnits="userSpaceOnUse"
            x1="100"
            y1="214"
            x2="165"
            y2="325"
          >
            <stop offset="0%" stopColor="#fdf8ec" />
            <stop offset="60%" stopColor="#f0e4cc" />
            <stop offset="100%" stopColor="#d5c2a0" />
          </linearGradient>
          <linearGradient
            id="tomo-haori"
            gradientUnits="userSpaceOnUse"
            x1="120"
            y1="350"
            x2="300"
            y2="500"
          >
            <stop offset="0%" stopColor="var(--tomo-haori-start, #202b43)" />
            <stop offset="100%" stopColor="var(--tomo-haori-end, #101622)" />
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
              stroke="var(--tomo-weave, #d8b26a)"
              strokeOpacity="0.24"
              strokeWidth="1"
            />
            <path
              d="M17 0V34M0 17H34"
              stroke="var(--tomo-weave, #d8b26a)"
              strokeOpacity="0.1"
              strokeWidth="1"
            />
          </pattern>
        </defs>

        <circle cx="210" cy="210" r="172" fill="url(#tomo-aura)" />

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
          fill="var(--tomo-belt, #a8431f)"
          stroke="var(--tomo-belt-edge, #d4572b)"
          strokeWidth="2"
        />
        <path
          d="M138 481H282"
          stroke="var(--tomo-weave, #d8b26a)"
          strokeOpacity="0.6"
          strokeWidth="2"
        />
        <path
          d="M210 446L220 462L210 478L200 462Z"
          fill="var(--tomo-emblem, #f07a3e)"
          opacity="0.9"
        />

        {/* thick wild neck ruff */}
        <path
          d="M210 150C260 150 296 176 306 210C330 230 336 268 318 296C330 330 306 364 272 372C252 396 214 400 194 380C164 394 128 382 116 354C88 344 72 312 84 284C62 260 68 222 94 206C102 174 140 150 210 150Z"
          fill="url(#tomo-fur-dark)"
          stroke="#24272c"
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <path
          d="M98 206C70 212 52 234 56 256C70 240 84 228 100 222Z"
          fill="#6a7178"
          stroke="#24272c"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="M84 268C54 276 40 302 48 324C64 304 78 290 94 282Z"
          fill="#4a5057"
          stroke="#24272c"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="M104 330C78 344 66 372 78 390C90 368 104 350 120 340Z"
          fill="#6a7178"
          stroke="#24272c"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="M140 366C124 392 128 414 146 424C150 402 158 384 170 372Z"
          fill="#4a5057"
          stroke="#24272c"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="M196 384C190 412 198 430 214 436C216 414 218 396 222 386Z"
          fill="#5c636a"
          stroke="#24272c"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="M280 366C296 392 292 414 274 424C270 402 262 384 250 372Z"
          fill="#4a5057"
          stroke="#24272c"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="M316 330C342 344 354 372 342 390C330 368 316 350 300 340Z"
          fill="#6a7178"
          stroke="#24272c"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="M336 268C366 276 380 302 372 324C356 304 342 290 326 282Z"
          fill="#4a5057"
          stroke="#24272c"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="M322 206C350 212 368 234 364 256C350 240 336 228 320 222Z"
          fill="#6a7178"
          stroke="#24272c"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="M118 240C96 246 84 262 88 278C102 264 112 252 128 246Z"
          fill="#6a7178"
          stroke="#2b2f35"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <path
          d="M302 240C324 246 336 262 332 278C318 264 308 252 292 246Z"
          fill="#6a7178"
          stroke="#2b2f35"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <path
          d="M128 236C138 256 142 280 138 302M292 236C282 256 278 280 282 302M158 330C172 340 190 344 202 342M262 330C248 340 230 344 218 342"
          stroke="#949ba2"
          strokeOpacity="0.32"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M72 246C80 240 88 234 96 230M64 292C74 286 84 280 92 274M96 340C104 330 112 320 120 312M148 386C156 376 164 368 172 362M306 246C298 240 290 234 282 230M348 292C338 286 328 280 320 274M324 340C316 330 308 320 300 312M272 386C264 376 256 368 248 362"
          stroke="#a7aeb5"
          strokeOpacity="0.28"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* rounded boar ears */}
        <path
          d="M126 132C102 118 88 88 98 64C122 72 144 96 152 120Z"
          fill="url(#tomo-fur-dark)"
          stroke="#1e2126"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="M122 118C108 104 100 82 106 70C120 80 134 96 140 110Z"
          fill="#a9736f"
          opacity="0.8"
        />
        <path
          d="M294 132C318 118 332 88 322 64C298 72 276 96 268 120Z"
          fill="url(#tomo-fur-dark)"
          stroke="#1e2126"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="M298 118C312 104 320 82 314 70C300 80 286 96 280 110Z"
          fill="#a9736f"
          opacity="0.8"
        />

        {/* head */}
        <path
          d="M210 78C272 78 314 112 318 168C322 208 304 238 286 252C276 262 268 276 262 292C250 312 228 318 210 316C192 318 170 312 158 292C152 276 144 262 134 252C116 238 98 208 102 168C106 112 148 78 210 78Z"
          fill="url(#tomo-fur)"
          stroke="#1e2126"
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <path
          d="M210 84C250 84 282 104 298 136C272 118 244 112 210 112C176 112 148 118 122 136C138 104 170 84 210 84Z"
          fill="url(#tomo-fur-light)"
          opacity="0.6"
        />
        <path
          d="M196 106C190 124 190 140 196 154M224 106C230 124 230 140 224 154M124 196C116 214 116 232 122 246M296 196C304 214 304 232 298 246M146 262C154 272 166 278 178 280M274 262C266 272 254 278 242 280"
          stroke="#b9c0c5"
          strokeOpacity="0.35"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M112 214C108 238 116 260 132 274M308 214C312 238 304 260 288 274"
          stroke="#4a5057"
          strokeOpacity="0.5"
          strokeWidth="4"
          strokeLinecap="round"
        />

        {/* snout bridge */}
        <path
          d="M210 178C225 182 234 208 238 242L182 242C186 208 195 182 210 178Z"
          fill="#757d84"
          stroke="#4b5157"
          strokeWidth="2.5"
        />
        <path
          d="M210 188C212 204 212 222 211 238"
          stroke="#b3bac0"
          strokeOpacity="0.5"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* fierce angled brows */}
        <path
          d="M110 178C128 150 162 146 186 158L178 172C158 162 138 166 122 186Z"
          fill="#2b3037"
          stroke="#1e2126"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M310 178C292 150 258 146 234 158L242 172C262 162 282 166 298 186Z"
          fill="#2b3037"
          stroke="#1e2126"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M203 170C207 182 207 194 203 204M217 170C213 182 213 194 217 204"
          stroke="#3f454c"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.7"
        />

        {/* eye sockets */}
        <path
          d="M120 188C126 164 152 156 176 168C186 174 188 190 180 202C170 218 144 220 128 206C122 200 119 194 120 188Z"
          fill="#22252a"
        />
        <path
          d="M300 188C294 164 268 156 244 168C234 174 232 190 240 202C250 218 276 220 292 206C298 200 301 194 300 188Z"
          fill="#22252a"
        />

        {/* large intense eyes */}
        <g className="boar-eye__iris">
          <ellipse
            className="boar-eye__glow"
            cx="151"
            cy="189"
            rx="27"
            ry="21"
            fill="#3fc9b4"
            opacity="0.22"
          />
          <ellipse
            cx="151"
            cy="189"
            rx="23"
            ry="17.5"
            fill="url(#tomo-iris)"
            stroke="#0e3f3a"
            strokeWidth="3"
          />
          <ellipse cx="151" cy="189" rx="7" ry="12" fill="#08110f" />
          <circle cx="143" cy="180" r="4" fill="#e9fff9" />
          <circle cx="160" cy="197" r="2" fill="#c9f5ec" opacity="0.85" />
        </g>
        <g className="boar-eye__iris">
          <ellipse
            className="boar-eye__glow"
            cx="269"
            cy="189"
            rx="27"
            ry="21"
            fill="#3fc9b4"
            opacity="0.22"
          />
          <ellipse
            cx="269"
            cy="189"
            rx="23"
            ry="17.5"
            fill="url(#tomo-iris)"
            stroke="#0e3f3a"
            strokeWidth="3"
          />
          <ellipse cx="269" cy="189" rx="7" ry="12" fill="#08110f" />
          <circle cx="261" cy="180" r="4" fill="#e9fff9" />
          <circle cx="278" cy="197" r="2" fill="#c9f5ec" opacity="0.85" />
        </g>
        <path
          d="M128 186C140 166 160 160 177 170L174 178C158 171 142 176 133 194Z"
          fill="#596067"
          stroke="#22252a"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M292 186C280 166 260 160 243 170L246 178C262 171 278 176 287 194Z"
          fill="#596067"
          stroke="#22252a"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M126 204C136 216 154 220 168 214M294 204C284 216 266 220 252 214"
          stroke="#171a1e"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.65"
        />

        {/* open battle-mouth */}
        <path
          d="M142 294C168 306 252 306 278 294C282 318 260 344 210 346C160 344 138 318 142 294Z"
          fill="#2a1115"
          stroke="#180a0c"
          strokeWidth="3"
        />
        <path
          d="M184 334C196 326 224 326 236 334C226 347 194 347 184 334Z"
          fill="#8d3a44"
        />
        <path
          d="M162 304L174 304L169 324Z"
          fill="#f6efdd"
          stroke="#d8c8a6"
          strokeWidth="1.5"
        />
        <path
          d="M258 304L246 304L251 324Z"
          fill="#f6efdd"
          stroke="#d8c8a6"
          strokeWidth="1.5"
        />
        <path
          d="M188 332L196 332L192 320Z"
          fill="#f6efdd"
          stroke="#d8c8a6"
          strokeWidth="1.5"
        />
        <path
          d="M232 332L224 332L228 320Z"
          fill="#f6efdd"
          stroke="#d8c8a6"
          strokeWidth="1.5"
        />

        {/* broad pink snout */}
        <ellipse cx="210" cy="274" rx="57" ry="33" fill="#b06e6d" opacity="0.55" />
        <ellipse
          cx="210"
          cy="264"
          rx="59"
          ry="37"
          fill="url(#tomo-snout)"
          stroke="#a96563"
          strokeWidth="4"
        />
        <path
          d="M154 272C170 296 250 296 266 272"
          stroke="#a96563"
          strokeOpacity="0.6"
          strokeWidth="3"
          fill="none"
        />
        <ellipse
          cx="185"
          cy="264"
          rx="12"
          ry="16"
          fill="#3b2023"
          stroke="#8a4f4e"
          strokeWidth="2"
        />
        <ellipse cx="185" cy="259" rx="6" ry="5" fill="#5c3536" opacity="0.8" />
        <ellipse
          cx="235"
          cy="264"
          rx="12"
          ry="16"
          fill="#3b2023"
          stroke="#8a4f4e"
          strokeWidth="2"
        />
        <ellipse cx="235" cy="259" rx="6" ry="5" fill="#5c3536" opacity="0.8" />
        <path
          d="M210 244C206 258 206 274 210 286"
          stroke="#c07b76"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.65"
        />

        {/* cheek fur in front of the ruff */}
        <path
          d="M104 214C84 226 76 250 90 264C94 244 106 230 120 224Z"
          fill="#5c636a"
          stroke="#24272c"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M316 214C336 226 344 250 330 264C326 244 314 230 300 224Z"
          fill="#5c636a"
          stroke="#24272c"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M114 272C94 282 86 306 100 318C104 298 116 286 130 280Z"
          fill="#4a5057"
          stroke="#24272c"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M306 272C326 282 334 306 320 318C316 298 304 286 290 280Z"
          fill="#4a5057"
          stroke="#24272c"
          strokeWidth="3"
          strokeLinejoin="round"
        />

        {/* prominent ivory tusks curving up the cheeks */}
        <path
          d="M160 322C130 318 104 296 96 264C92 244 98 226 110 214C108 236 112 254 122 270C134 290 150 302 170 310Z"
          fill="url(#tomo-tusk)"
          stroke="#b7a383"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="M120 266C130 286 144 299 160 307"
          stroke="#cbb894"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M260 322C290 318 316 296 324 264C328 244 322 226 310 214C312 236 308 254 298 270C286 290 270 302 250 310Z"
          fill="url(#tomo-tusk)"
          stroke="#b7a383"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="M300 266C290 286 276 299 260 307"
          stroke="#cbb894"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
