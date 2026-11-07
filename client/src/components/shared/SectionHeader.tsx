import { cn } from '../../lib/utils';

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  accent?: boolean;
}

export function SectionHeader({ title, subtitle, accent = true }: SectionHeaderProps) {
  return (
    <div className="mb-6">
      <h2 className={cn(
        'text-xl font-semibold text-gray-900 leading-tight',
        accent && 'after:content-["."] after:absolute after:-right-4 after:top-1/2 after:-translate-y-1/2 after:w-1 after:h-5 after:bg-primary-600'
      )}>
        {title}
      </h2>
      {subtitle && (
        <p className="mt-1 text-sm text-gray-500">
          {subtitle}
        </p>
      )}
    </div>
  );
}