import type { Metadata, Viewport } from "next";
import { Alegreya_Sans, IM_Fell_English } from "next/font/google";
import "./globals.css";
const body = Alegreya_Sans({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-body" });
const display = IM_Fell_English({ subsets: ["latin"], weight: "400", variable: "--font-display" });
export const metadata: Metadata = { title: "Werewolf Night", description: "Host a game of Werewolf with friends. Everyone plays from their own phone.", robots: { index: false } };
export const viewport: Viewport = { themeColor: "#0a0d0c", width: "device-width", initialScale: 1, viewportFit: "cover" };
export default function Root({ children }: { children: React.ReactNode }) { return <html lang="en" className={`${body.variable} ${display.variable}`}><body>{children}</body></html>; }
