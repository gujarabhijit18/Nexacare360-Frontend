import React, { useEffect } from 'react';
import { AppTheme } from './AppTheme';

let providerCount = 0;

export const AppThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  useEffect(() => {
    providerCount++;
    const root = document.documentElement;

    // Apply Typography
    root.style.setProperty('--font-primary', AppTheme.typography.fontFamily.primary);
    root.style.setProperty('--font-fallback', AppTheme.typography.fontFamily.fallback);
    document.body.style.fontFamily = `var(--font-primary), var(--font-fallback)`;

    // Apply Brand Colors
    root.style.setProperty('--color-primary', AppTheme.colors.brand.primary);
    root.style.setProperty('--color-primary-hover', AppTheme.colors.brand.primaryHover);
    root.style.setProperty('--color-secondary', AppTheme.colors.brand.secondary);

    const updateCssVariables = () => {
      const isDark = root.classList.contains('dark');
      if (isDark) {
        root.style.setProperty('--bg-app', AppTheme.colors.dark.background.app);
        root.style.setProperty('--bg-page', AppTheme.colors.dark.background.page);
        root.style.setProperty('--bg-card', AppTheme.colors.dark.background.card);
        root.style.setProperty('--text-heading', AppTheme.colors.dark.text.heading);
        root.style.setProperty('--text-primary', AppTheme.colors.dark.text.primary);
        root.style.setProperty('--text-secondary', AppTheme.colors.dark.text.secondary);
      } else {
        root.style.setProperty('--bg-app', AppTheme.colors.background.app);
        root.style.setProperty('--bg-page', AppTheme.colors.background.page);
        root.style.setProperty('--bg-card', AppTheme.colors.background.card);
        root.style.setProperty('--text-heading', AppTheme.colors.text.heading);
        root.style.setProperty('--text-primary', AppTheme.colors.text.primary);
        root.style.setProperty('--text-secondary', AppTheme.colors.text.secondary);
      }
    };

    updateCssVariables();

    // Observe class attribute on document.documentElement for dynamic dark/light switching
    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.attributeName === 'class') {
          updateCssVariables();
        }
      }
    });
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });

    // Inject or update singleton <style id="app-theme-provider-style">
    let style = document.getElementById('app-theme-provider-style') as HTMLStyleElement | null;
    if (!style) {
      style = document.createElement('style');
      style.id = 'app-theme-provider-style';
      document.head.appendChild(style);
    }

    style.textContent = `
      * {
        font-family: ${AppTheme.typography.fontFamily.primary}, ${AppTheme.typography.fontFamily.fallback} !important;
      }
      
      /* Light Mode Enforcement */
      html:not(.dark) body {
        background-color: ${AppTheme.colors.background.app};
        color: ${AppTheme.colors.text.primary};
      }
      html:not(.dark) h1:not([class*="text-"]), html:not(.dark) h2:not([class*="text-"]), html:not(.dark) h3:not([class*="text-"]), html:not(.dark) h4:not([class*="text-"]), html:not(.dark) h5:not([class*="text-"]), html:not(.dark) h6:not([class*="text-"]) {
        color: ${AppTheme.colors.text.heading};
      }
      html:not(.dark) .glass-card, html:not(.dark) .glassmorphism, html:not(.dark) .card {
        background: ${AppTheme.components.card.background} !important;
        border-radius: ${AppTheme.components.card.radius} !important;
        border: ${AppTheme.components.card.border} !important;
        box-shadow: ${AppTheme.components.card.shadow} !important;
      }
      html:not(.dark) input, html:not(.dark) select, html:not(.dark) textarea {
        background-color: ${AppTheme.components.input.background} !important;
        border: 1px solid ${AppTheme.components.input.border} !important;
        color: ${AppTheme.components.input.text} !important;
        border-radius: ${AppTheme.components.input.radius} !important;
      }
      html:not(.dark) input:focus, html:not(.dark) select:focus, html:not(.dark) textarea:focus {
        border-color: ${AppTheme.components.input.focusBorder} !important;
        outline: none !important;
        box-shadow: 0 0 0 2px ${AppTheme.colors.brand.primaryLight} !important;
      }
      html:not(.dark) input::placeholder, html:not(.dark) textarea::placeholder {
        color: ${AppTheme.components.input.placeholder} !important;
      }
      html:not(.dark) th, html:not(.dark) thead {
        background-color: ${AppTheme.components.table.header.background} !important;
        color: ${AppTheme.components.table.header.text} !important;
      }
      html:not(.dark) .text-neutral-400, html:not(.dark) .text-neutral-500 {
        color: ${AppTheme.colors.text.secondary} !important;
      }

      /* Dark Mode Enforcement */
      html.dark {
        --bg-app: #030712 !important;
        --bg-page: #0b0f19 !important;
        --bg-card: #0b0f19 !important;
        --text-heading: #ffffff !important;
        --text-primary: #f8fafc !important;
        --text-secondary: #94a3b8 !important;
      }
      html.dark, html.dark body, html.dark #root {
        background-color: #030712 !important;
        color: #f8fafc !important;
      }
      html.dark h1, html.dark h2, html.dark h3, html.dark h4, html.dark h5, html.dark h6, html.dark .font-heading {
        color: #ffffff !important;
      }
      html.dark .bg-white {
        background-color: #0b0f19 !important;
      }
      html.dark .bg-white\/80, html.dark .bg-white\/90, html.dark .bg-white\/95 {
        background-color: #0b0f19 !important;
      }
      html.dark [class*="bg-\[\#F8FAFC\]"],
      html.dark [class*="bg-\[\#f8fafc\]"] {
        background-color: #030712 !important;
      }
      html.dark .glass-card, html.dark .glassmorphism, html.dark .card {
        background: #0b0f19 !important;
        border-radius: ${AppTheme.components.card.radius} !important;
        border: 1px solid rgba(255, 255, 255, 0.08) !important;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4) !important;
      }
      html.dark input, html.dark select, html.dark textarea {
        background-color: #0f172a !important;
        border: 1px solid rgba(255, 255, 255, 0.15) !important;
        color: #ffffff !important;
        border-radius: ${AppTheme.components.input.radius} !important;
      }
      html.dark select option {
        background-color: #0f172a !important;
        color: #f8fafc !important;
      }
      html.dark input:focus, html.dark select:focus, html.dark textarea:focus {
        border-color: #6366f1 !important;
        outline: none !important;
        box-shadow: 0 0 0 2px rgba(99, 102, 241, 0.25) !important;
      }
      html.dark input::placeholder, html.dark textarea::placeholder {
        color: #94a3b8 !important;
      }
      html.dark table {
        color: #f8fafc !important;
      }
      html.dark th, html.dark thead {
        background-color: #0f172a !important;
        color: #f8fafc !important;
        border-color: rgba(255, 255, 255, 0.08) !important;
      }
      html.dark tbody {
        background-color: #0b0f19 !important;
        color: #f8fafc !important;
      }
      html.dark tbody tr {
        background-color: #0b0f19 !important;
        color: #f8fafc !important;
        border-color: rgba(255, 255, 255, 0.08) !important;
      }
      html.dark tbody tr:hover {
        background-color: #1e293b !important;
      }
      html.dark tbody td {
        border-color: rgba(255, 255, 255, 0.08) !important;
      }
      html.dark th.sticky, html.dark td.sticky, html.dark .sticky {
        background-color: #0b0f19 !important;
        border-color: rgba(255, 255, 255, 0.08) !important;
      }
      html.dark tbody tr:hover td.sticky {
        background-color: #1e293b !important;
      }
      html.dark .text-neutral-900, html.dark .text-neutral-800 {
        color: #ffffff !important;
      }
      html.dark .text-neutral-700, html.dark .text-neutral-600 {
        color: #cbd5e1 !important;
      }
      html.dark .text-neutral-400, html.dark .text-neutral-500 {
        color: #94a3b8 !important;
      }
      html.dark .bg-neutral-50, html.dark .bg-neutral-100 {
        background-color: #0f172a !important;
      }
      html.dark .bg-neutral-50\/60 {
        background-color: rgba(15, 23, 42, 0.6) !important;
      }
      html.dark .border-neutral-200, 
      html.dark .border-neutral-200\/80, 
      html.dark .border-neutral-200\/90, 
      html.dark .border-neutral-100, 
      html.dark .border-neutral-300 {
        border-color: rgba(255, 255, 255, 0.08) !important;
      }
      html.dark .bg-emerald-50, html.dark .bg-emerald-50\/60 {
        background-color: rgba(16, 185, 129, 0.12) !important;
      }
      html.dark .border-emerald-200, html.dark .border-emerald-200\/80 {
        border-color: rgba(16, 185, 129, 0.25) !important;
      }
      html.dark .text-emerald-800, html.dark .text-emerald-950 {
        color: #6ee7b7 !important;
      }
      html.dark .bg-amber-50, html.dark .bg-amber-50\/60 {
        background-color: rgba(245, 158, 11, 0.12) !important;
      }
      html.dark .border-amber-200, html.dark .border-amber-200\/80 {
        border-color: rgba(245, 158, 11, 0.25) !important;
      }
      html.dark .text-amber-800, html.dark .text-amber-950 {
        color: #fde047 !important;
      }
      html.dark .bg-orange-50, html.dark .bg-orange-50\/60 {
        background-color: rgba(249, 115, 22, 0.12) !important;
      }
      html.dark .border-orange-200, html.dark .border-orange-200\/80 {
        border-color: rgba(249, 115, 22, 0.25) !important;
      }
      html.dark .text-orange-800, html.dark .text-orange-950 {
        color: #fdba74 !important;
      }
      html.dark .bg-rose-50, html.dark .bg-rose-50\/60 {
        background-color: rgba(244, 63, 94, 0.12) !important;
      }
      html.dark .border-rose-200, html.dark .border-rose-200\/80 {
        border-color: rgba(244, 63, 94, 0.25) !important;
      }
      html.dark .text-rose-800, html.dark .text-rose-950 {
        color: #fda4af !important;
      }
      html.dark .bg-teal-50 {
        background-color: rgba(20, 184, 166, 0.12) !important;
      }
      html.dark .border-teal-100, html.dark .border-teal-200 {
        border-color: rgba(20, 184, 166, 0.25) !important;
      }
      html.dark .bg-purple-50 {
        background-color: rgba(168, 85, 247, 0.12) !important;
      }
      html.dark .border-purple-100, html.dark .border-purple-200 {
        border-color: rgba(168, 85, 247, 0.25) !important;
      }
      html.dark .bg-indigo-50 {
        background-color: rgba(99, 102, 241, 0.12) !important;
      }
      html.dark .border-indigo-100 {
        border-color: rgba(99, 102, 241, 0.25) !important;
      }

      /* Shared Buttons (Primary) */
      button.bg-indigo-600, button.bg-blue-600, .btn-primary {
        background-color: ${AppTheme.components.button.primary.background} !important;
        color: ${AppTheme.components.button.primary.text} !important;
        border-radius: ${AppTheme.components.button.primary.radius} !important;
      }
      button.bg-indigo-600:hover, button.bg-blue-600:hover, .btn-primary:hover {
        background-color: ${AppTheme.components.button.primary.hover} !important;
      }
    `;

    return () => {
      providerCount--;
      observer.disconnect();
      if (providerCount <= 0) {
        providerCount = 0;
        const el = document.getElementById('app-theme-provider-style');
        if (el && el.parentNode) {
          el.parentNode.removeChild(el);
        }
      }
    };
  }, []);

  return <>{children}</>;
};

export default AppThemeProvider;
