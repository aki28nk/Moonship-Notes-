"use client";

interface DashboardHeaderProps {
  onOpenMenu: () => void;
}

export function DashboardHeader({ onOpenMenu }: DashboardHeaderProps) {
  return (
    <header className="flex items-start justify-between px-5 pt-7">
      <h1 className="text-[42px] font-semibold leading-[1.05] tracking-display text-chalk">
        My
        <br />
        Notes
      </h1>
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label="Open menu"
        className="mt-1 grid size-11 shrink-0 place-items-center rounded-[14px] border border-hairline bg-surface text-chalk transition active:scale-95 hover:border-[#3a3a3f]"
      >
        <span className="grid grid-cols-2 gap-[5px]" aria-hidden>
          {[0, 1, 2, 3].map((dot) => (
            <span key={dot} className="size-[4.5px] rounded-full bg-white" />
          ))}
        </span>
      </button>
    </header>
  );
}
