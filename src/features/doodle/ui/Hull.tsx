import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** The ship: a cream hull with rivets, nose to the right and fins to the left. */
export function Hull({ children, className, title, count }: { children: ReactNode; className?: string; title: string; count: string }) {
  return (
    <div className={cn('relative flex min-h-0 flex-col', className)}>
      <svg viewBox="0 0 100 400" preserveAspectRatio="none" className="absolute top-[4%] -left-[3.200vw] hidden h-[92%] w-[7vw] min-[900px]:block" aria-hidden><path d="M100 0Q36 40 4 0v140q46 20 96 24zM100 400Q36 360 4 400V260q46-20 96-24z" fill="#ee6c2b" stroke="#0b2a3f" strokeWidth="4" vectorEffect="non-scaling-stroke" /></svg>
      <div className="dd-panel relative flex min-h-0 flex-1 flex-col overflow-hidden p-[clamp(12px,1.300vw,26px)] min-[900px]:!rounded-r-[14vh] min-[900px]:pr-[7vw] min-[900px]:pb-[calc(clamp(12px,1.300vw,26px)+34px)]">
        {/* nose cone, belly stripes and rivets */}
        <span aria-hidden className="absolute inset-y-0 right-0 hidden w-[5.200vw] border-l-[5px] border-[#0b2a3f] bg-[#ee6c2b] shadow-[inset_16px_0_0_#d9a441,inset_-26px_0_40px_-10px_rgba(110,34,8,.55)] min-[900px]:block" />
        <span aria-hidden className="absolute bottom-0 left-0 hidden h-[34px] w-[calc(100%-5.200vw)] min-[900px]:block" style={{ background: 'linear-gradient(#11506b 0 14px,transparent 14px 20px,#4fa9c4 20px 25px,transparent 25px)' }} />
        <div className="mb-1 flex items-center gap-3 border-b-[3px] border-dotted border-[#b9a67f] pb-2">
          <span className="dd-h text-[clamp(20px,1.900vw,38px)]">{title}</span>
          <span className="dd-num ml-auto rounded-full bg-[#0b2a3f] px-4 py-0.5 text-[clamp(18px,1.700vw,34px)] text-[#f4e9d3]">{count}</span>
        </div>
        {children}
      </div>
    </div>
  );
}
