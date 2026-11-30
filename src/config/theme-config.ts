import type { ThemeConfig } from 'antd';

export const APP_THEME: ThemeConfig = {
  token: {
    colorPrimary: '#005be2',
    colorInfo: '#1876ff',
    colorSuccess: '#45b675',
    colorWarning: '#ff860c',
    colorError: '#ff334b',
    colorText: '#3a404a',
    colorTextSecondary: '#6f7b95',
    colorTextPlaceholder: '#a8b2c8',
    colorBorder: '#d1d1e0',
    colorBgMask: 'rgba(0, 0, 0, 0.6)',
    colorBgContainerDisabled: '#f6f6f9',
    colorTextDisabled: '#a8b2c8',
    borderRadius: 4,
    fontFamily: "'Pretendard', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    fontSize: 12,
    controlHeight: 32,
  },
  components: {
    // Loading spinner icon is 48×48 at every size (antd centres the icon with these values).
    Spin: {
      dotSize: 48,
      dotSizeSM: 48,
      dotSizeLG: 48,
    },
    Button: {
      borderRadius: 4,
      controlHeight: 32,
      controlHeightSM: 24,
      fontWeight: 600,
    },
    Input: {
      borderRadius: 4,
      controlHeight: 32,
      controlHeightSM: 28,
      activeBorderColor: '#1876ff',
      hoverBorderColor: '#929fba',
    },
    InputNumber: {
      borderRadius: 4,
      controlHeight: 32,
      controlHeightSM: 28,
      activeBorderColor: '#1876ff',
    },
    Select: {
      borderRadius: 4,
      controlHeight: 32,
      controlHeightSM: 28,
      optionSelectedBg: '#eaf8ff',
      optionActiveBg: '#f6f6f9',
      optionSelectedColor: '#005be2',
    },
    Radio: {
      colorPrimary: '#1876ff',
    },
    Checkbox: {
      colorPrimary: '#1876ff',
      borderRadiusSM: 4,
    },
    Switch: {
      colorPrimary: '#1876ff',
      colorTextQuaternary: '#666699',
      colorTextTertiary: '#505077',
    },
    Modal: {
      borderRadiusLG: 4,
      headerBg: '#f6f6f9',
      titleColor: '#545c6d',
      titleFontSize: 12,
    },
    Table: {
      headerBg: '#f6f6f9',
      headerColor: '#6f7b95',
      headerBorderRadius: 0,
      borderColor: '#eaeaf1',
      rowHoverBg: '#f6f6f9',
      colorText: '#3a404a',
      fontSize: 13,
    },
    DatePicker: {
      colorPrimary: '#005be2',
      borderRadius: 4,
      cellHeight: 24,
      cellWidth: 24,
      withoutTimeCellHeight: 24,
      cellHoverBg: '#f6f6f9',
      cellActiveWithRangeBg: '#eaf8ff',
      cellHoverWithRangeBg: '#d5ebff',
    },
  },
};
