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

    // Dynamic style block injection to override and enforce Premium Healthcare Design System
    const style = document.createElement('style');
    style.innerHTML = `
      * {
        font-family: ${AppTheme.typography.fontFamily.primary}, ${AppTheme.typography.fontFamily.fallback} !important;
      }
      body {
        background-color: ${AppTheme.colors.background.app} !important;
        color: ${AppTheme.colors.text.primary} !important;
      }
      h1, h2, h3, h4, h5, h6, .font-heading {
        color: ${AppTheme.colors.text.heading} !important;
      }
      /* Cards */
      .glass-card, .glassmorphism, .card {
        background: ${AppTheme.components.card.background} !important;
        border-radius: ${AppTheme.components.card.radius} !important;
        border: ${AppTheme.components.card.border} !important;
        box-shadow: ${AppTheme.components.card.shadow} !important;
      }
      /* Inputs */
      input, select, textarea {
        background-color: ${AppTheme.components.input.background} !important;
        border: 1px solid ${AppTheme.components.input.border} !important;
        color: ${AppTheme.components.input.text} !important;
        border-radius: ${AppTheme.components.input.radius} !important;
        height: ${AppTheme.components.input.height};
      }
      input:focus, select:focus, textarea:focus {
        border-color: ${AppTheme.components.input.focusBorder} !important;
        outline: none !important;
        box-shadow: 0 0 0 2px ${AppTheme.colors.brand.primaryLight} !important;
      }
      input::placeholder, textarea::placeholder {
        color: ${AppTheme.components.input.placeholder} !important;
      }
      /* Tables */
      th, thead {
        background-color: ${AppTheme.components.table.header.background} !important;
        color: ${AppTheme.components.table.header.text} !important;
      }
      tr:hover td {
        background-color: ${AppTheme.components.table.row.hover} !important;
      }
      /* Buttons (Primary) */
      button.bg-indigo-600, button.bg-blue-600, .btn-primary {
        background-color: ${AppTheme.components.button.primary.background} !important;
        color: ${AppTheme.components.button.primary.text} !important;
        border-radius: ${AppTheme.components.button.primary.radius} !important;
      }
      button.bg-indigo-600:hover, button.bg-blue-600:hover, .btn-primary:hover {
        background-color: ${AppTheme.components.button.primary.hover} !important;
      }
      /* Utility colors */
      .text-neutral-400, .text-neutral-500 {
        color: ${AppTheme.colors.text.secondary} !important;
      }
      .bg-[#0b0f19], .bg-neutral-900 {
        background-color: ${AppTheme.colors.background.page} !important;
      }
    `;
    document.head.appendChild(style);

    return () => {
      document.head.removeChild(style);
    };
  }, []);

  return <>{children}</>;
};
