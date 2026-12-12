import type { Metadata, Viewport } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { Dancing_Script, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Splash } from "@/components/splash";

const script = Dancing_Script({
  variable: "--font-dancing",
  subsets: ["latin"],
  weight: ["600", "700"],
  display: "swap",
});


const inter = Plus_Jakarta_Sans({
  variable: "--font-app",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#f58a07",
};

export const metadata: Metadata = {
  title: "Daily Life Planner",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Planner", statusBarStyle: "default" },
  icons: {
    icon: [
      { url: "/favicon.ico?v=3", sizes: "any" },
      { url: "/favicon-512.png?v=3", type: "image/png", sizes: "512x512" },
    ],
    shortcut: "/favicon.ico?v=3",
    apple: "/favicon-512.png?v=3",
  },
  description:
    "All-in-one personal productivity: tasks, calendar, habits, goals, notes and analytics.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning className={`${inter.variable} ${script.variable} h-full`}>
      <body className="min-h-full">
        <ClerkProvider
          signInUrl="/sign-in"
          signUpUrl="/sign-up"
          signInFallbackRedirectUrl="/dashboard"
          signUpFallbackRedirectUrl="/dashboard"
          localization={{
            dividerText: "or continue with",
            signIn: {
              start: {
                title: "Welcome Back!",
                subtitle: "Sign in to continue to your planner",
              },
            },
          }}
        >
          <Splash />
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}
