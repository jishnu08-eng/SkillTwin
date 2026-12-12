export const AVATAR_OPTIONS = [
  { id: 'avatar-indigo', label: 'Cobalt Monogram', bg: 'bg-indigo-600', ring: 'ring-indigo-200' },
  { id: 'avatar-teal', label: 'Teal Pulse', bg: 'bg-teal-600', ring: 'ring-teal-200' },
  { id: 'avatar-slate', label: 'Executive Slate', bg: 'bg-slate-800', ring: 'ring-slate-300' },
  { id: 'avatar-amber', label: 'Warm Amber', bg: 'bg-amber-700', ring: 'ring-amber-200' },
  { id: 'avatar-emerald', label: 'Forest Emerald', bg: 'bg-emerald-700', ring: 'ring-emerald-200' },
  { id: 'avatar-rose', label: 'Crimson Rose', bg: 'bg-rose-700', ring: 'ring-rose-200' },
];

export function AvatarBadge({
  fullName,
  avatarId,
  avatarDataUrl,
  size = 'md',
}: {
  fullName: string;
  avatarId?: string;
  avatarDataUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const initials = (fullName || 'ST')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() || '')
    .join('');

  const sizeClass =
    size === 'lg' ? 'w-16 h-16 text-lg' : size === 'sm' ? 'w-8 h-8 text-xs' : 'w-10 h-10 text-sm';

  if (avatarDataUrl) {
    return (
      <img
        src={avatarDataUrl}
        alt={fullName}
        referrerPolicy="no-referrer"
        className={`${sizeClass} rounded-lg object-cover border border-slate-200 shrink-0`}
      />
    );
  }

  const preset = AVATAR_OPTIONS.find((a) => a.id === avatarId) || AVATAR_OPTIONS[0];
  return (
    <div
      className={`${sizeClass} ${preset.bg} text-white font-semibold rounded-lg flex items-center justify-center shrink-0 select-none`}
      aria-label={fullName}
    >
      {initials || 'ST'}
    </div>
  );
}
