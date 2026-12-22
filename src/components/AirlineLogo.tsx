import React from 'react';
import {
  AircraftCategory,
  AirlineLogoMotif,
  LiveryPatternId,
} from '../sim/airlineRegistry';

interface AirlineLogoProps {
  motif: AirlineLogoMotif;
  primaryColor: string;
  secondaryColor: string;
  size?: number;
  className?: string;
}

export const AirlineLogo: React.FC<AirlineLogoProps> = ({
  motif,
  primaryColor,
  secondaryColor,
  size = 24,
  className = '',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      className={className}
      aria-hidden="true"
    >
      <circle cx="20" cy="20" r="18.5" fill="rgba(248,250,252,0.96)" stroke={primaryColor} strokeWidth="2.2" />
      {motif === 'crescent_wings' && (
        <g>
          <path
            d="M25.5 9.5A12 12 0 1 0 30.2 26.8A9.2 9.2 0 1 1 25.5 9.5Z"
            fill={primaryColor}
          />
          <path d="M16 21.5L32.5 14L24.5 23.5Z" fill={secondaryColor} />
        </g>
      )}
      {motif === 'sky_compass' && (
        <g>
          <circle cx="20" cy="20" r="12" fill="none" stroke={secondaryColor} strokeWidth="1.8" />
          <polygon points="20,6.5 23.6,20 20,33.5 16.4,20" fill={primaryColor} />
          <polygon points="7.5,20 20,17.2 32.5,20 20,22.8" fill={secondaryColor} />
        </g>
      )}
      {motif === 'delta_crest' && (
        <g>
          <polygon points="20,7.5 32.5,29.5 7.5,29.5" fill={primaryColor} />
          <polygon points="20,16 28,29.5 17.5,25.5" fill={secondaryColor} />
        </g>
      )}
      {motif === 'twin_star' && (
        <g>
          <polygon
            points="16,12 18.1,18.2 24.5,20.5 18.1,22.8 16,29 13.9,22.8 7.5,20.5 13.9,18.2"
            fill={primaryColor}
          />
          <polygon
            points="26,9.5 27.4,13.6 31.5,15 27.4,16.4 26,20.5 24.6,16.4 20.5,15 24.6,13.6"
            fill={secondaryColor}
          />
        </g>
      )}
      {motif === 'royal_crown' && (
        <g>
          <polygon
            points="8,26 10.5,13 16.5,19.5 20,9.5 23.5,19.5 29.5,13 32,26"
            fill={secondaryColor}
          />
          <rect x="8.5" y="27" width="23" height="3.2" rx="1" fill={primaryColor} />
        </g>
      )}
      {motif === 'apex_falcon' && (
        <g>
          <path
            d="M7.5 27Q18 6.5 33 13Q22.5 18.5 25.5 28Q17.5 21.5 7.5 27Z"
            fill={primaryColor}
          />
          <path d="M14 25Q20.5 15 31 16.5L21 21.5Z" fill={secondaryColor} />
        </g>
      )}
    </svg>
  );
};

interface AircraftProfilePreviewProps {
  primaryColor: string;
  secondaryColor: string;
  liveryPattern: LiveryPatternId;
  category: AircraftCategory;
  registration: string;
  airlineName: string;
  className?: string;
}

export const AircraftProfilePreview: React.FC<AircraftProfilePreviewProps> = ({
  primaryColor,
  secondaryColor,
  liveryPattern,
  category,
  registration,
  airlineName,
  className = '',
}) => {
  const isJet = category === 'private' || category === 'business';
  return (
    <svg viewBox="0 0 360 112" className={className} role="img" aria-label={`${airlineName} ${registration} livery preview`}>
      <defs>
        <linearGradient id={`fus-${registration}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="68%" stopColor="#e2e8f0" />
          <stop offset="100%" stopColor={liveryPattern === 'executive_split' || liveryPattern === 'royal_stripe' ? '#1e293b' : '#94a3b8'} />
        </linearGradient>
      </defs>

      {/* Subtle runway shadow */}
      <ellipse cx="182" cy="96" rx={isJet ? 105 : 132} ry="6" fill="rgba(2,6,23,0.45)" />

      {/* Tail Fin */}
      {isJet ? (
        <g>
          <polygon points="274,60 302,16 322,16 300,60" fill={primaryColor} />
          <polygon points="282,60 308,16 315,16 290,60" fill={secondaryColor} opacity="0.9" />
          {/* T-Tail Horizontal Stabilizer */}
          <path d="M294,16 L328,16 L324,20 L292,20 Z" fill="#f1f5f9" />
        </g>
      ) : (
        <g>
          <polygon points="266,58 308,10 330,10 302,58" fill={primaryColor} />
          <polygon
            points={
              liveryPattern === 'diagonal_tail'
                ? '282,58 316,10 330,10 300,58'
                : '274,48 318,24 322,32 280,55'
            }
            fill={secondaryColor}
          />
        </g>
      )}

      {/* Fuselage Body */}
      <path
        d={
          isJet
            ? 'M68,68 C68,58 92,52 126,52 L272,52 C292,52 308,58 312,62 C302,68 286,74 264,74 L118,74 C88,74 68,72 68,68 Z'
            : 'M40,68 C40,54 68,45 104,45 L268,45 C292,45 316,53 324,58 C312,68 292,76 266,76 L102,76 C66,76 40,74 40,68 Z'
        }
        fill={`url(#fus-${registration})`}
        stroke="rgba(15,23,42,0.35)"
        strokeWidth="1.2"
      />

      {/* Livery Pattern Stripe */}
      {liveryPattern === 'swept_ribbon' ? (
        <path d={isJet ? 'M70,69 Q188,61 308,57 L305,63 Q188,68 70,71 Z' : 'M42,70 Q180,59 316,52 L313,59 Q180,66 42,73 Z'} fill={primaryColor} />
      ) : liveryPattern === 'horizon_wave' ? (
        <path d={isJet ? 'M70,67 C140,62 220,73 308,60 L306,66 C220,77 140,68 70,71 Z' : 'M42,67 C128,60 222,76 318,58 L314,65 C222,80 128,68 42,72 Z'} fill={primaryColor} />
      ) : (
        <rect x={isJet ? 72 : 44} y={isJet ? 65 : 64} width={isJet ? 232 : 264} height="4.5" fill={primaryColor} />
      )}
      <rect x={isJet ? 72 : 44} y={isJet ? 69.5 : 68.5} width={isJet ? 232 : 264} height="2" fill={secondaryColor} />

      {/* Cockpit Windows */}
      <path
        d={isJet ? 'M84,59 L102,56 L104,61 L83,62 Z' : 'M56,56 L78,51 L82,58 L55,60 Z'}
        fill="#0f172a"
      />

      {/* Passenger Windows */}
      {Array.from({ length: isJet ? 8 : 16 }).map((_, idx) => (
        <rect
          key={idx}
          x={isJet ? 120 + idx * 17 : 102 + idx * 10}
          y={isJet ? 57 : 54}
          width={isJet ? 6.5 : 4.5}
          height={isJet ? 5 : 6}
          rx="2"
          fill="#0f172a"
          opacity="0.82"
        />
      ))}

      {/* Wing & Engine */}
      {isJet ? (
        <g>
          {/* Rear-mounted jet engine */}
          <rect x="242" y="54" width="32" height="11" rx="5" fill="#cbd5e1" stroke="#334155" strokeWidth="1" />
          <rect x="240" y="55" width="4" height="9" rx="2" fill={primaryColor} />
          {/* Wing */}
          <polygon points="164,70 218,70 232,78 152,78" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.9" />
          <polygon points="228,74 236,68 238,76" fill={primaryColor} />
        </g>
      ) : (
        <g>
          <polygon points="154,68 220,68 242,78 140,78" fill="#cbd5e1" stroke="#64748b" strokeWidth="0.9" />
          <rect x="164" y="72" width="30" height="13" rx="5" fill="#f1f5f9" stroke="#334155" strokeWidth="1" />
          <rect x="162" y="73" width="4" height="11" rx="2" fill={primaryColor} />
        </g>
      )}

      {/* Landing Gear */}
      <g stroke="#334155" strokeWidth="2">
        <line x1={isJet ? 98 : 80} y1="74" x2={isJet ? 98 : 80} y2="90" />
        <line x1={isJet ? 196 : 190} y1="76" x2={isJet ? 196 : 190} y2="91" />
      </g>
      <circle cx={isJet ? 98 : 80} cy="91" r="3.4" fill="#0f172a" />
      <circle cx={isJet ? 196 : 190} cy="91.5" r="4.2" fill="#0f172a" />
      <circle cx={isJet ? 204 : 199} cy="91.5" r="4.2" fill="#0f172a" />

      {/* Title & Registration */}
      <text
        x={isJet ? 120 : 102}
        y={isJet ? 50 : 42}
        fontSize="8.5"
        fontWeight="800"
        fill={primaryColor}
        fontFamily="Plus Jakarta Sans, sans-serif"
      >
        {airlineName.toUpperCase()}
      </text>
      <text
        x="244"
        y={isJet ? 49 : 42}
        fontSize="7.5"
        fontWeight="700"
        fill="#cbd5e1"
        fontFamily="JetBrains Mono, monospace"
      >
        {registration}
      </text>
    </svg>
  );
};
