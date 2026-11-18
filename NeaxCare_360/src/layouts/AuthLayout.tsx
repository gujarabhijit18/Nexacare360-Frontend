export function AuthLayout({ children }: { children: React.ReactNode }) {
  return <div className="h-full min-h-0 min-w-0 w-full overflow-y-auto bg-white dark:bg-[#030712] transition-colors">{children}</div>;
}
