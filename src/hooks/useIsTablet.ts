import { useWindowDimensions } from 'react-native';

const TABLET_BREAKPOINT = 720;

export function useIsTablet(): boolean {
  const { width } = useWindowDimensions();
  return width >= TABLET_BREAKPOINT;
}

export function useResponsiveLayout(): { isTablet: boolean; width: number; height: number } {
  const { width, height } = useWindowDimensions();
  return {
    isTablet: width >= TABLET_BREAKPOINT,
    width,
    height,
  };
}
