import type { Metadata } from 'next';
import './globals.css';
import { Sidebar } from '@/components/layout/sidebar';
import { ToastContainer } from '@/components/ui/toast';

export const metadata: Metadata = {
  title: 'Soil Health Intelligence Dashboard',
  description: 'Interactive soil data explorer — iSDAsoil · SoilGrids · HWSD v2',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="flex h-screen overflow-hidden bg-bg-primary text-text-primary antialiased">
        <Sidebar />
        <main className="flex flex-1 min-w-0 overflow-hidden">
          {children}
        </main>
        <ToastContainer />
      </body>
    </html>
  );
}
