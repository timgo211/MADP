import { CATEGORIES, type CategoryCode } from '@atlas/shared';
import { cn } from '../lib/cn.ts';

export function CategoryDot({ category, className }: { category: CategoryCode; className?: string }) {
  return <span aria-hidden className={cn('inline-block size-2.5 shrink-0 rounded-full', className)} style={{ background: CATEGORIES[category].color }} />;
}
