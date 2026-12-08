import { Redirect } from 'expo-router';

import { LoadError } from '@/components/load-error';
import { Loading } from '@/components/loading';
import { useApp } from '@/store/app-context';
import { useAuth } from '@/store/auth-context';

export default function Index() {
  const { ready: authReady, currentUser } = useAuth();
  const { ready: appReady, settings, loadError, retryLoad } = useApp();

  if (!authReady || !appReady) {
    return loadError ? (
      <LoadError message={loadError} onRetry={retryLoad} />
    ) : (
      <Loading label="Loading BudgetQuest..." />
    );
  }

  if (!currentUser) {
    return <Redirect href="/login" />;
  }

  if (!settings?.onboardingComplete) {
    return <Redirect href="/onboarding" />;
  }

  return <Redirect href="/home" />;
}
