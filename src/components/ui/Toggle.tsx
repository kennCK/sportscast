interface ToggleProps {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: string;
  size?: 'sm' | 'md';
}

export function Toggle({ checked, onChange, label, size = 'md' }: ToggleProps) {
  const track = size === 'sm'
    ? 'w-8 h-4'
    : 'w-10 h-5';
  const thumb = size === 'sm'
    ? 'w-3 h-3 translate-x-0.5'
    : 'w-3.5 h-3.5 translate-x-0.5';
  const thumbOn = size === 'sm'
    ? 'translate-x-4'
    : 'translate-x-5';

  return (
    <label className="flex items-center gap-2 cursor-pointer select-none">
      <div
        className={`relative ${track} rounded-full transition-colors duration-200 ${checked ? 'bg-indigo-600' : 'bg-white/10'}`}
        onClick={() => onChange(!checked)}
      >
        <div
          className={`absolute top-0.5 ${thumb} rounded-full bg-white transition-transform duration-200 ${checked ? thumbOn : ''}`}
        />
      </div>
      {label && <span className="text-xs text-slate-400">{label}</span>}
    </label>
  );
}
