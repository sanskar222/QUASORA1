import "@fontsource/anton/latin-400.css";
import "@fontsource-variable/dm-sans/index.css";
import "./globals.css";
export const metadata = {
  title: "Himalaya | Digital Dining",
  description: "Explore the menu and order directly from your table.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
