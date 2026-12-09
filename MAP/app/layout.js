import Script from 'next/script';
import { Bebas_Neue } from 'next/font/google';

// Font configuration with preload - Bebas Neue weight 400 only
const bebasNeue = Bebas_Neue({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-bebas-neue',
  display: 'swap',
});

export const metadata = {
  title: "My Assessment Performance",
  description: "My Assessment Performance — Basketball Athlete Tracker",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={bebasNeue.variable}>
      <head>
        <link rel="icon" href="/assets/logo.png" />
        {/* Font preconnect already handled by next/font */}
        
        {/* CDN Scripts - beforeInteractive for Chart.js/HTML2Canvas needed early */}
        <Script
          src="https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js"
          strategy="beforeInteractive"
        />
        <Script
          src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"
          strategy="beforeInteractive"
        />
        
        {/* Pre-render session check */}
        <Script src="/js/auth/session-check.js" strategy="beforeInteractive" />
      </head>
      <body>{children}</body>
    </html>
  );
}