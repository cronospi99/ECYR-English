import { cn } from '@/lib/cn';

/** The lamp of the studio door: lit while somebody is on the air. */
export const Live = ({ on, className }: { on: boolean; className?: string }) => <span className={cn('yd-live', !on && 'off', className)} aria-hidden>LIVE</span>;
