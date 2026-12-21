import { useState } from 'react';

interface ProfileAvatarProps {
  name?: string;
  photoUrl?: string;
  size?: 'sm' | 'md' | 'lg' | 'hero';
}

const SIZE_CLASSES = {
  sm: 'w-9 h-9 text-xs rounded-lg',
  md: 'w-12 h-12 text-base rounded-xl',
  lg: 'w-20 h-20 text-2xl rounded-xl',
  hero: 'w-full aspect-[4/3] sm:aspect-[16/10] text-4xl rounded-xl',
};

export function ProfileAvatar({ name = 'V', photoUrl, size = 'md' }: ProfileAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const initial = (name.trim()[0] ?? 'V').toUpperCase();

  if (photoUrl && !imgFailed) {
    return (
      <img
        src={photoUrl}
        alt={name}
        onError={() => setImgFailed(true)}
        className={`${SIZE_CLASSES[size]} object-cover border border-border bg-sand shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${SIZE_CLASSES[size]} bg-sand/70 text-forest border border-border flex flex-col items-center justify-center font-serif font-medium shrink-0 select-none`}
      aria-label={name}
    >
      <span>{initial}</span>
      {size === 'hero' && (
        <span className="mt-1 font-sans text-[11px] uppercase tracking-widest text-muted">
          No photo uploaded
        </span>
      )}
    </div>
  );
}
