import "leaflet/dist/leaflet.css";
import "./globals.css";
import { Archivo, IBM_Plex_Mono } from "next/font/google";
const archivo = Archivo({ subsets: ["latin"], weight: ["400", "600", "700", "800"] });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "600"], variable: "--font-mono" });
export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };
export const metadata = {
  title: "9atra, dispatch des appels au don de sang vérifiés",
  description: "Un coordinateur humain vérifie le besoin, 9atra mobilise les donneurs compatibles en vagues, puis l'appel se ferme.",
};
export default function RootLayout({ children }) {
  return <html lang="fr"><body className={`${archivo.className} ${mono.variable}`}>{children}</body></html>;
}
