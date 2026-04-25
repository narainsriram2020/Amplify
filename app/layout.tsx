import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ghost Writer — Turn Your Rant Into Civic Action",
  description:
    "Paste your complaint about a local issue. Get a formal testimony, podium speech, email, petition, letter to the editor, social post, action plan, and Q&A prep — all in one click. Built for people who want to participate in local government but don't know the formalities.",
  keywords: [
    "civic engagement",
    "public testimony",
    "city council",
    "local government",
    "speech writer",
    "podium speech",
    "civic action",
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <meta name="theme-color" content="#F4F1EA" />
      </head>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
