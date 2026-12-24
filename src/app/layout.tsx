import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Buwara product research",
  description: "Product ideas being tested by Buwara.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
