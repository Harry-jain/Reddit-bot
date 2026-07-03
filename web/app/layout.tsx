import "./globals.css";

export const metadata = {
  title: "Trend Pulse — Reddit & HN MCP",
  description: "Trending posts, sentiment, and topic clusters from Reddit and Hacker News, via MCP.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;1,9..144,500&family=IBM+Plex+Mono:wght@400;500&family=Public+Sans:wght@400;500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <div className="halo-field" aria-hidden="true">
          <span className="halo halo-1" />
          <span className="halo halo-2" />
          <span className="halo halo-3" />
        </div>
        {children}
      </body>
    </html>
  );
}
