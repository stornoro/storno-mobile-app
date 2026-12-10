import { goBackOrRoot } from '../backNavigation';

describe('goBackOrRoot', () => {
  it('pops when the stack has a screen underneath', () => {
    const router = { canGoBack: () => true, back: jest.fn(), replace: jest.fn() };
    goBackOrRoot(router, '/(tabs)/invoices');
    expect(router.back).toHaveBeenCalledTimes(1);
    expect(router.replace).not.toHaveBeenCalled();
  });

  // A screen opened from a push notification or a deep link sits alone on its stack:
  // the native back button did nothing there.
  it('goes to the tab root when there is nothing to pop', () => {
    const router = { canGoBack: () => false, back: jest.fn(), replace: jest.fn() };
    goBackOrRoot(router, '/(tabs)/invoices');
    expect(router.back).not.toHaveBeenCalled();
    expect(router.replace).toHaveBeenCalledWith('/(tabs)/invoices');
  });
});
