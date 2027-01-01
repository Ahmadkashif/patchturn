import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { product } from "@config";
import { env } from "@/server/env";
import "./globals.css";

export const generateMetadata = (): Metadata => ({
  metadataBase: new URL(env.appUrl),
  title: { default: `${product.name}: log potholes from the truck, and patch the right one first`, template: `%s | ${product.name}` },
  description: "Put a phone on the dash of a town truck and tap the potholes in the photos. Patchturn makes a map and a list that says which to patch first.",
  openGraph: { siteName: product.name, type: "website", images: ["/share.png"] }, twitter: { card: "summary_large_image" },
});
export const viewport: Viewport = { themeColor: "#3b4347", viewportFit: "cover" };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
