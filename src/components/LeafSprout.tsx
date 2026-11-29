import { memo } from "react";

export const LeafSprout = memo(function LeafSprout() {
  return (
    <svg
      className="sprout"
      viewBox="0 0 360 360"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="tomo-body" cx="38%" cy="28%" r="82%">
          <stop offset="0%" stopColor="#e0f8e8" />
          <stop offset="52%" stopColor="#b9e8ca" />
          <stop offset="100%" stopColor="#9bd6b0" />
        </radialGradient>
        <linearGradient id="tomo-leaf-left" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#a6e9bd" />
          <stop offset="100%" stopColor="#63c68a" />
        </linearGradient>
        <linearGradient id="tomo-leaf-right" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#a6e9bd" />
          <stop offset="100%" stopColor="#63c68a" />
        </linearGradient>
      </defs>

      <g className="sprout__float">
        <ellipse
          className="sprout__shadow"
          cx="180"
          cy="289"
          rx="76"
          ry="8"
          fill="#3f6b52"
          opacity="0.12"
        />

        <g className="sprout__leaves">
          <path
            className="sprout__leaf sprout__leaf--left"
            d="M180 121 C166 116 151 101 141 82 C133 67 129 52 134 43 C146 43 158 53 168 68 C178 83 182 102 180 121 Z"
            fill="url(#tomo-leaf-left)"
            stroke="#5aab78"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <path
            className="sprout__leaf sprout__leaf--right"
            d="M180 121 C194 116 209 101 219 82 C227 67 231 52 226 43 C214 43 202 53 192 68 C182 83 178 102 180 121 Z"
            fill="url(#tomo-leaf-right)"
            stroke="#5aab78"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <path
            className="sprout__stem"
            d="M176 128 C176 114 177 103 180 92 C183 103 184 114 184 128"
            fill="none"
            stroke="#5aab78"
            strokeWidth="6"
            strokeLinecap="round"
          />
        </g>

        <g className="sprout__body">
          <ellipse
            cx="180"
            cy="201.6"
            rx="100.8"
            ry="95.4"
            fill="url(#tomo-body)"
            stroke="#6cb389"
            strokeWidth="5"
          />
          <ellipse cx="180" cy="218" rx="66" ry="58" fill="#e4f9eb" opacity="0.55" />
          <ellipse
            cx="145"
            cy="172"
            rx="24"
            ry="16"
            fill="#ffffff"
            opacity="0.26"
            transform="rotate(-24 145 172)"
          />

          <g className="sprout__face">
            <g className="sprout__eye sprout__eye--left">
              <ellipse cx="151" cy="203" rx="13.5" ry="17.5" fill="#2e4a3a" />
              <circle cx="146.5" cy="197" r="4.2" fill="#ffffff" opacity="0.9" />
              <circle cx="155" cy="208" r="2" fill="#ffffff" opacity="0.5" />
            </g>
            <g className="sprout__eye sprout__eye--right">
              <ellipse cx="209" cy="203" rx="13.5" ry="17.5" fill="#2e4a3a" />
              <circle cx="204.5" cy="197" r="4.2" fill="#ffffff" opacity="0.9" />
              <circle cx="213" cy="208" r="2" fill="#ffffff" opacity="0.5" />
            </g>
            <ellipse cx="132" cy="230" rx="15" ry="8" fill="#ffc9a8" opacity="0.7" />
            <ellipse cx="228" cy="230" rx="15" ry="8" fill="#ffc9a8" opacity="0.7" />
            <path
              className="sprout__mouth"
              d="M169 233 Q180 242 191 233"
              fill="none"
              stroke="#2e4a3a"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <circle cx="180" cy="239" r="2.2" fill="#ff9f8a" opacity="0.55" />
          </g>

          <g className="sprout__arms">
            <ellipse
              cx="104"
              cy="225"
              rx="14"
              ry="10"
              fill="#a9dfba"
              stroke="#6cb389"
              strokeWidth="4"
              transform="rotate(18 104 225)"
            />
            <ellipse
              cx="256"
              cy="225"
              rx="14"
              ry="10"
              fill="#a9dfba"
              stroke="#6cb389"
              strokeWidth="4"
              transform="rotate(-18 256 225)"
            />
          </g>
        </g>
      </g>
    </svg>
  );
});
