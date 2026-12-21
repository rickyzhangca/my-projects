import type { ReactNode } from "react";
import { Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router";

import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { siteMeta } from "@/lib/meta";

import "../index.css";

export const meta = siteMeta;

export const Layout = ({ children }: { children: ReactNode }) => (
  <html className="bg-zinc-100 text-zinc-900" lang="en">
    <head>
      <meta charSet="utf-8" />
      <meta content="width=device-width, initial-scale=1" name="viewport" />
      <link href="/favicon.svg" rel="icon" type="image/svg+xml" />
      <Meta />
      <Links />
      <script
        async
        src="https://www.googletagmanager.com/gtag/js?id=G-5T75DYXGHZ"
      />
      <script src="/analytics.js" />
    </head>
    <body className="flex min-h-dvh flex-col">
      <Header />
      <div className="mx-3 grow border-r border-l border-zinc-300 md:mx-10 xl:mx-12 2xl:mx-auto 2xl:w-[1660px]">
        {children}
      </div>
      <Footer />
      <ScrollRestoration />
      <Scripts />
    </body>
  </html>
);

export default function Root() {
  return <Outlet />;
}
