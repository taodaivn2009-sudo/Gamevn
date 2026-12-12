import React from 'react';
import { Nation } from '../sim/types';

interface FlagBadgeProps {
  nation: Nation;
  size?: 'sm' | 'md' | 'lg';
}

export const FlagBadge: React.FC<FlagBadgeProps> = ({ nation, size = 'md' }) => {
  const dims =
    size === 'sm' ? 'w-6 h-4' : size === 'lg' ? 'w-11 h-7' : 'w-8 h-5';

  const { primary, secondary, accent, emblem } = nation.flag;

  return (
    <svg
      viewBox="0 0 36 24"
      className={`${dims} rounded-[3px] shrink-0 border border-white/15 shadow-sm`}
      aria-label={nation.name.en}
      role="img"
    >
      {emblem === 'star' && (
        <>
          <rect width="36" height="24" fill={primary} />
          <polygon
            points="18,4.8 19.7,10.1 25.3,10.1 20.8,13.4 22.5,18.7 18,15.4 13.5,18.7 15.2,13.4 10.7,10.1 16.3,10.1"
            fill={accent}
          />
        </>
      )}

      {emblem === 'stars' && (
        <>
          <rect width="36" height="24" fill={primary} />
          <polygon
            points="7.5,4 8.5,7 11.7,7 9.1,8.8 10.1,11.8 7.5,10 4.9,11.8 5.9,8.8 3.3,7 6.5,7"
            fill={accent}
          />
          <circle cx="14" cy="4.5" r="1.1" fill={accent} />
          <circle cx="16" cy="7.2" r="1.1" fill={accent} />
          <circle cx="16" cy="10.4" r="1.1" fill={accent} />
          <circle cx="14" cy="13" r="1.1" fill={accent} />
        </>
      )}

      {emblem === 'sun' && (
        <>
          <rect width="36" height="24" fill={primary} />
          <circle cx="18" cy="12" r="6" fill={accent} />
        </>
      )}

      {emblem === 'taegeuk' && (
        <>
          <rect width="36" height="24" fill={primary} />
          <circle cx="18" cy="12" r="5.5" fill={accent} />
          <path d="M12.5,12 A5.5,5.5 0 0,0 23.5,12 A2.75,2.75 0 0,1 18,12 A2.75,2.75 0 0,0 12.5,12 Z" fill={secondary} />
          <line x1="6" y1="6" x2="10" y2="9" stroke="#111827" strokeWidth="1.4" />
          <line x1="26" y1="9" x2="30" y2="6" stroke="#111827" strokeWidth="1.4" />
          <line x1="6" y1="18" x2="10" y2="15" stroke="#111827" strokeWidth="1.4" />
          <line x1="26" y1="15" x2="30" y2="18" stroke="#111827" strokeWidth="1.4" />
        </>
      )}

      {emblem === 'stripes' && nation.id === 'th' && (
        <>
          <rect width="36" height="24" fill={secondary} />
          <rect y="4" width="36" height="16" fill={accent} />
          <rect y="8" width="36" height="8" fill={primary} />
        </>
      )}

      {emblem === 'stripes' && nation.id !== 'th' && (
        <>
          <rect width="36" height="24" fill={accent} />
          {[0, 4, 8, 12, 16, 20].map((y) => (
            <rect key={y} y={y} width="36" height="2.2" fill={secondary} />
          ))}
          <rect width="16" height="13" fill={primary} />
          <circle cx="4" cy="4" r="1" fill={accent} />
          <circle cx="8" cy="4" r="1" fill={accent} />
          <circle cx="12" cy="4" r="1" fill={accent} />
          <circle cx="6" cy="7.5" r="1" fill={accent} />
          <circle cx="10" cy="7.5" r="1" fill={accent} />
          <circle cx="4" cy="10.5" r="1" fill={accent} />
          <circle cx="8" cy="10.5" r="1" fill={accent} />
          <circle cx="12" cy="10.5" r="1" fill={accent} />
        </>
      )}

      {emblem === 'tricolor' && (
        <>
          <rect width="36" height="12" fill={primary} />
          <rect y="12" width="36" height="12" fill={secondary} />
        </>
      )}

      {emblem === 'crescent' && (
        <>
          <rect width="36" height="12" fill={primary} />
          <rect y="12" width="36" height="12" fill={secondary} />
          <circle cx="9.5" cy="6" r="3.6" fill="#FFFFFF" />
          <circle cx="11" cy="6" r="3.1" fill={primary} />
          <circle cx="14.5" cy="4.5" r="0.8" fill="#FFFFFF" />
          <circle cx="16.5" cy="6" r="0.8" fill="#FFFFFF" />
          <circle cx="14.5" cy="7.8" r="0.8" fill="#FFFFFF" />
        </>
      )}

      {emblem === 'chakra' && (
        <>
          <rect width="36" height="8" fill={primary} />
          <rect y="8" width="36" height="8" fill="#FFFFFF" />
          <rect y="16" width="36" height="8" fill={secondary} />
          <circle cx="18" cy="12" r="2.8" fill="none" stroke={accent} strokeWidth="1" />
        </>
      )}

      {emblem === 'southern_cross' && (
        <>
          <rect width="36" height="24" fill={primary} />
          <rect width="16" height="11" fill={primary} />
          <line x1="0" y1="0" x2="16" y2="11" stroke="#FFFFFF" strokeWidth="2.4" />
          <line x1="16" y1="0" x2="0" y2="11" stroke="#FFFFFF" strokeWidth="2.4" />
          <line x1="8" y1="0" x2="8" y2="11" stroke={secondary} strokeWidth="2.6" />
          <line x1="0" y1="5.5" x2="16" y2="5.5" stroke={secondary} strokeWidth="2.6" />
          <circle cx="26" cy="7" r="1.3" fill={accent} />
          <circle cx="30" cy="12" r="1.2" fill={accent} />
          <circle cx="25" cy="17" r="1.3" fill={accent} />
          <circle cx="22" cy="12" r="1" fill={accent} />
          <circle cx="9" cy="17" r="1.8" fill={accent} />
        </>
      )}
    </svg>
  );
};
