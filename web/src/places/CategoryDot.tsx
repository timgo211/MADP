import { categoryColor, type CategoryCode } from '@atlas/shared';
import { cn } from '../lib/cn.ts';
import { useIsDark } from '../settings/theme.ts';

export function CategoryDot({ category, className }: { category: CategoryCode; className?: string }) {
  const isDark = useIsDark();
  return <span aria-hidden className={cn('inline-block size-2.5 shrink-0 rounded-full', className)} style={{ background: categoryColor(category, isDark) }} />;
}
