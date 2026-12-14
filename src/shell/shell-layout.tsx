import type { ReactNode } from "react";
import { Link } from "react-router";
import { libraryUrl } from "#src/urls";

/** The app chrome around every screen. */
export function ShellLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <header className="border-b">
        <nav className="mx-auto flex max-w-5xl items-center px-4 py-3">
          <Link to={libraryUrl()} className="font-semibold text-lg">
            YT Sleep Studio
          </Link>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
