import type { ReactNode } from "react";
import "../(studio)/studio.css";

// A job's console, in its own document: the studio opens it in a window of its
// own, on the right of the screen (see components/jobs/JobConsole.tsx).
export default function ConsoleLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
