import type { ReactNode } from 'react';

interface AvatarProps {
  src?: string | null;
  name?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'post' | 'lg' | 'xl';
  className?: string;
  children?: ReactNode;
}

const sizeClasses: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'w-7 h-7 text-xs',
  sm: 'w-9 h-9 text-xs',
  md: 'w-10 h-10 text-sm',
  post: 'w-11 h-11 text-sm',
  lg: 'w-12 h-12 text-base',
  xl: 'w-24 h-24 sm:w-28 sm:h-28 text-3xl',
};

const Avatar = ({ src, name, size = 'md', className = '', children }: AvatarProps) => {
  const initial = (name ?? '').trim().charAt(0).toUpperCase() || 'U';
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-subtle text-secondary font-semibold ${sizeClasses[size]} ${className}`}
    >
      {src ? (
        <img
          src={src}
          alt={name || 'Profile photo'}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
        />
      ) : (
        initial
      )}
      {children}
    </span>
  );
};

export default Avatar;
