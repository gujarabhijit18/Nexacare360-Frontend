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

    // Dynamic style block injection to override Tailwind arbitrary values if needed
    const style = document.createElement('style');
    style.innerHTML = `
      * {
        font-family: ${AppTheme.typography.fontFamily.primary}, ${AppTheme.typography.fontFamily.fallback} !important;
      }
      h1, h2, h3, h4, h5, h6, .font-heading {
        color: ${AppTheme.colors.text.heading} !important;
      }
      .dark h1, .dark h2, .dark h3, .dark h4, .dark h5, .dark h6, .dark .font-heading {
        color: ${AppTheme.colors.text.white} !important;
      }
    `;
    document.head.appendChild(style);

    return () => {
      document.head.removeChild(style);
    };
  }, []);

  return <>{children}</>;
};
