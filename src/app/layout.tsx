import type { Metadata } from "next";
import { Inter, Outfit } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import { Navbar } from "@/components/Navbar";
import { getSettings } from "@/repositories/settings.repository";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

const outfit = Outfit({
  variable: "--font-title",
  subsets: ["latin"],
});

// The academy name is a parent setting (Parent -> Settings), so it is read per request, not at build time
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { systemName } = await getSettings();
  return {
    title: systemName,
    description: "A fun and interactive learning platform for kids",
  };
}

const THEME_INIT_SCRIPT = `try{var d=localStorage.getItem("theme-dark")==="true";var c=localStorage.getItem("theme-color")||"blue";var r=document.documentElement;if(d)r.classList.add("dark");r.classList.add("theme-"+c);}catch(e){}`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { systemName } = await getSettings();
  return (
    <html lang="en" className={`${inter.variable} ${outfit.variable}`} suppressHydrationWarning>
      <head>
        {/* Apply the saved theme before first paint to avoid a light/dark flash */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="font-sans antialiased bg-background text-foreground min-h-screen flex flex-col">
        <ThemeProvider>
          <Navbar systemName={systemName} />
          <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 print:p-0 print:max-w-none">
            {children}
          </main>
        </ThemeProvider>
      </body>
    </html>
  );
}
