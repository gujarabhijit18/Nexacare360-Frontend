export const AppTheme = {
  typography: {
    fontFamily: {
      primary: "'Inter', sans-serif",
      fallback: "'Roboto', 'Segoe UI', 'Helvetica Neue', 'Arial', sans-serif",
    },
    sizes: {
      pageTitle: { fontSize: '28px', fontWeight: 700, lineHeight: '36px' },
      sectionTitle: { fontSize: '22px', fontWeight: 600, lineHeight: '30px' },
      cardTitle: { fontSize: '18px', fontWeight: 600, lineHeight: '26px' },
      formLabel: { fontSize: '15px', fontWeight: 600, lineHeight: '22px' },
      inputText: { fontSize: '16px', fontWeight: 400, lineHeight: '24px' },
      placeholder: { fontSize: '15px', fontWeight: 400, lineHeight: '22px' },
      dropdown: { fontSize: '16px', fontWeight: 400, lineHeight: '24px' },
      tableHeader: { fontSize: '15px', fontWeight: 600, lineHeight: '22px' },
      tableData: { fontSize: '15px', fontWeight: 400, lineHeight: '22px' },
      button: { fontSize: '15px', fontWeight: 600, lineHeight: '22px' },
      helperText: { fontSize: '13px', fontWeight: 400, lineHeight: '18px' },
      errorText: { fontSize: '13px', fontWeight: 500, lineHeight: '18px' },
      caption: { fontSize: '12px', fontWeight: 400, lineHeight: '18px' },
    }
  },
  colors: {
    brand: {
      primary: '#2563EB',
      primaryHover: '#1D4ED8',
      primaryLight: '#DBEAFE',
      secondary: '#0F172A',
      secondaryLight: '#334155',
      accent: '#7C3AED',
      accentLight: '#EDE9FE',
    },
    text: {
      heading: '#111827',
      primary: '#111827',
      secondary: '#374151',
      body: '#4B5563',
      label: '#1F2937',
      placeholder: '#6B7280',
      disabled: '#9CA3AF',
      white: '#FFFFFF',
    },
    status: {
      success: '#16A34A',
      warning: '#D97706',
      error: '#DC2626',
      info: '#0284C7',
    },
    background: {
      app: '#F8FAFC',
      page: '#FFFFFF',
      card: '#FFFFFF',
      sidebar: '#FFFFFF',
      header: '#FFFFFF',
      modal: '#FFFFFF',
      drawer: '#FFFFFF',
      hover: '#F1F5F9',
      selected: '#EFF6FF',
    },
    border: {
      default: '#D1D5DB',
      light: '#E5E7EB',
      focused: '#2563EB',
      error: '#DC2626',
    }
  },
  shadows: {
    small: '0 1px 3px rgba(0,0,0,.08)',
    medium: '0 4px 10px rgba(0,0,0,.10)',
    large: '0 10px 30px rgba(0,0,0,.12)',
  },
  radius: {
    small: '6px',
    medium: '8px',
    large: '12px',
    xl: '16px',
    round: '999px',
  },
  components: {
    heights: {
      button: '42px',
      input: '42px',
      dropdown: '42px',
      textarea: '100px', // Minimum 100px
      datePicker: '42px',
      search: '42px',
    },
    padding: {
      page: '24px',
      card: '20px',
      form: '16px',
      input: '12px 14px',
      button: '12px 18px',
      tableCell: '14px',
    }
  },
  spacing: {
    betweenLabelAndInput: '8px',
    betweenInputs: '16px',
    betweenSections: '24px',
    betweenCards: '20px',
    betweenButtons: '12px',
  }
};
