import React, { useEffect } from 'react';
import { AppTheme } from './AppTheme';

export const AppThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  useEffect(() => {
    const root = document.documentElement;

    // Apply Typography
    root.style.setProperty('--font-primary', AppTheme.typography.fontFamily.primary);
    root.style.setProperty('--font-fallback', AppTheme.typography.fontFamily.fallback);
    document.body.style.fontFamily = `var(--font-primary), var(--font-fallback)`;

    // Apply Brand Colors
    root.style.setProperty('--color-primary', AppTheme.colors.brand.primary);
    root.style.setProperty('--color-primary-hover', AppTheme.colors.brand.primaryHover);
    root.style.setProperty('--color-secondary', AppTheme.colors.brand.secondary);
    
    // Apply Backgrounds
    root.style.setProperty('--bg-app', AppTheme.colors.background.app);
    root.style.setProperty('--bg-page', AppTheme.colors.background.page);
    root.style.setProperty('--bg-card', AppTheme.colors.background.card);
    
    // Apply Text Colors
    root.style.setProperty('--text-heading', AppTheme.colors.text.heading);
    root.style.setProperty('--text-primary', AppTheme.colors.text.primary);
    root.style.setProperty('--text-secondary', AppTheme.colors.text.secondary);

    // Dynamic style block injection to enforce Premium Healthcare Design System with Dark/Light scoping
    const style = document.createElement('style');
    style.innerHTML = `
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
      html.dark body {
        background-color: #030712 !important;
        color: #f8fafc !important;
      }
      html.dark h1, html.dark h2, html.dark h3, html.dark h4, html.dark h5, html.dark h6, html.dark .font-heading {
        color: #ffffff !important;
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
      html.dark .border-neutral-200, html.dark .border-neutral-100, html.dark .border-neutral-300 {
        border-color: rgba(255, 255, 255, 0.08) !important;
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
    document.head.appendChild(style);

    return () => {
      document.head.removeChild(style);
    };
  }, []);

  return <>{children}</>;
};

