import React, { useEffect, useState } from 'react';
import {
  extractProfileImagePath,
  loadAuthenticatedAvatarUrl,
  readLocalAvatarDataCache,
} from '@/utils/userProfileSync';

interface AuthenticatedAvatarProps {
  src?: string | null;
  alt?: string;
  className?: string;
  fallback: React.ReactNode;
  cacheBust?: string | null;
}

export const AuthenticatedAvatar: React.FC<AuthenticatedAvatarProps> = ({
  src,
  alt = '',
  className,
  fallback,
  cacheBust,
}) => {
  const [displaySrc, setDisplaySrc] = useState('');

  useEffect(() => {
    let cancelled = false;
    const raw = extractProfileImagePath(src);

    if (!raw) {
      setDisplaySrc('');
      return;
    }

    if (/^(blob:|data:)/i.test(raw)) {
      setDisplaySrc(raw);
      return;
    }

    const localCached = readLocalAvatarDataCache(raw);
    setDisplaySrc(localCached);

    loadAuthenticatedAvatarUrl(raw, cacheBust)
      .then((url) => {
        if (!cancelled && url) setDisplaySrc(url);
      })
      .catch(() => {
        if (!cancelled && !localCached) setDisplaySrc('');
      });

    return () => {
      cancelled = true;
    };
  }, [src, cacheBust]);

  if (!displaySrc) return <>{fallback}</>;

  return (
    <img
      src={displaySrc}
      alt={alt}
      className={className}
      onError={() => setDisplaySrc('')}
    />
  );
};
