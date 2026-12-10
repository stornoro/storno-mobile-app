import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Appearance } from 'react-native';
import i18n from '../i18n';
import { Sentry } from '../utils/sentry';
import { colors, darkColors } from '../theme/colors';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    if (!__DEV__) {
      Sentry.captureException(error, { extra: { componentStack: errorInfo.componentStack } });
    }
  }

  private handleRetry = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      // The ErrorBoundary sits above the theme provider, so we can't use the
      // useTheme hook. Read the system appearance directly — this fallback
      // only ever renders on an unexpected crash.
      const isDark = Appearance.getColorScheme() === 'dark';
      const palette = isDark ? darkColors : colors;
      return (
        <View style={[styles.container, { backgroundColor: palette.background }]}>
          <Text style={[styles.title, { color: palette.text }]}>{i18n.t('errorBoundary.title')}</Text>
          <Text style={[styles.message, { color: palette.textSecondary }]}>
            {i18n.t('errorBoundary.message')}
          </Text>
          <TouchableOpacity
            style={[styles.button, { backgroundColor: palette.primary }]}
            onPress={this.handleRetry}
          >
            <Text style={styles.buttonText}>{i18n.t('errorBoundary.retry')}</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 8,
  },
  message: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  button: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  buttonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
});
