import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'InvenMóvil | Gestión inteligente',
  description: 'Aplicación Web Progresiva para el control de inventario en tiendas de conveniencia',
  manifest: '/manifest.json',
};

export const viewport: Viewport = {
  themeColor: '#2E7D32',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="bg-gray-100 text-gray-900 antialiased">
        <div className="mx-auto min-h-screen max-w-md bg-white shadow-lg">
          {children}
        </div>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', () => {
                  navigator.serviceWorker.register('/sw.js').catch(() => {});
                });
              }
            `,
          }}
        />
      </body>
    </html>
  );
}
