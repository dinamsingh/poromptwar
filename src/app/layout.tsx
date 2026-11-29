import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "OfferTrust — Proof before promise",
  description:
    "Issuer-verified offers. Candidate-controlled sharing. Evidence-led human review. Fictional demo.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
