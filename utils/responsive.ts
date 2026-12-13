import { useWindowDimensions } from 'react-native';

export interface ResponsiveLayout {
  width: number;
  height: number;
  isCompact: boolean;
  isShortScreen: boolean;
  isTablet: boolean;
  horizontalPadding: number;
  contentMaxWidth: number | undefined;
}

export function useResponsiveLayout(): ResponsiveLayout {
  const { width, height } = useWindowDimensions();
  const isCompact = width < 360;
  const isShortScreen = height < 700;
  const isTablet = width >= 600;

  return {
    width,
    height,
    isCompact,
    isShortScreen,
    isTablet,
    horizontalPadding: isCompact ? 14 : 20,
    contentMaxWidth: isTablet ? 640 : undefined,
  };
}
