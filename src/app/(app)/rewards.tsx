import { Ionicons } from '@expo/vector-icons';
import { Redirect } from 'expo-router';
import { format, parseISO } from 'date-fns';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { LoadError } from '@/components/load-error';
import { Loading } from '@/components/loading';
import { Page } from '@/components/page';
import { ProgressBar } from '@/components/progress-bar';
import { RewardCard } from '@/components/reward-card';
import { ThemedText } from '@/components/themed-text';
import { CLAIMABLE_REWARDS } from '@/constants/claim-rewards';
import { REWARD_CATALOG } from '@/constants/rewards';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useApp } from '@/store/app-context';
import { useAuth } from '@/store/auth-context';

export default function RewardsScreen() {
  const theme = useTheme();
  const { ready: authReady, currentUser } = useAuth();
  const { ready: appReady, quest, claimReward, loadError, retryLoad, settings, streak } =
    useApp();
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);
  const claimingRef = useRef(false);

  const handleClaim = async (rewardId: string) => {
    if (claimingRef.current) {
      return;
    }
    claimingRef.current = true;
    setClaimingId(rewardId);
    setClaimError(null);
    try {
      const claimed = await claimReward(rewardId);
      if (!claimed) {
        setClaimError('You do not have enough points yet.');
      }
    } catch (error) {
      setClaimError(
        error instanceof Error && error.message ? error.message : 'Something went wrong.',
      );
    } finally {
      claimingRef.current = false;
      setClaimingId(null);
    }
  };

  if (!authReady || !appReady) {
    return loadError ? (
      <LoadError message={loadError} onRetry={retryLoad} />
    ) : (
      <Loading label="Loading rewards..." />
    );
  }

  if (!currentUser) {
    return <Redirect href="/login" />;
  }

  if (!settings) {
    return <Redirect href="/onboarding" />;
  }

  const claimHistory = [...quest.claims].reverse();

  return (
    <Page>
      <View style={styles.header}>
        <ThemedText type="label" themeColor="textSecondary">
          Your quest
        </ThemedText>
        <ThemedText type="heading">Rewards</ThemedText>
        <ThemedText themeColor="textSecondary">
          Earn points by logging your spending, then claim demo perks. Spins are earned every 3
          consecutive logging days.
        </ThemedText>
      </View>

      <Card style={styles.cardStack}>
        <View style={styles.rowBetween}>
          <ThemedText type="caption" themeColor="textSecondary">
            Points balance
          </ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            {quest.spinsAvailable} spin{quest.spinsAvailable === 1 ? '' : 's'} available
          </ThemedText>
        </View>
        <View style={styles.amountRow}>
          <ThemedText type="subtitle" style={{ color: theme.primary }}>
            {quest.points}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            points
          </ThemedText>
        </View>
      </Card>

      <View style={styles.sectionHeader}>
        <ThemedText type="smallBold">Win badges</ThemedText>
        <ThemedText type="caption" themeColor="textSecondary">
          Stay under budget to unlock these.
        </ThemedText>
      </View>

      <View style={styles.list}>
        {REWARD_CATALOG.map((reward) => (
          <RewardCard
            key={reward.id}
            reward={reward}
            periodType={settings.periodType}
            bestStreak={streak.best}
          />
        ))}
      </View>

      <ThemedText type="smallBold">Claim a reward</ThemedText>

      {claimError ? (
        <View
          style={[
            styles.errorBanner,
            { backgroundColor: theme.dangerSoft, borderColor: theme.danger },
          ]}>
          <Ionicons name="alert-circle" size={16} color={theme.danger} />
          <ThemedText type="small" style={[styles.grow, { color: theme.danger }]}>
            {claimError}
          </ThemedText>
        </View>
      ) : null}

      <View style={styles.list}>
        {CLAIMABLE_REWARDS.map((reward) => {
          const affordable = quest.points >= reward.costPoints;
          const progress =
            reward.costPoints > 0 ? Math.min(1, quest.points / reward.costPoints) : 1;
          const away = Math.max(0, reward.costPoints - quest.points);
          return (
            <Card key={reward.id} style={styles.cardStack}>
              <View style={styles.rewardRow}>
                <View
                  style={[
                    styles.rewardIcon,
                    {
                      backgroundColor: affordable ? theme.successSoft : theme.backgroundSelected,
                    },
                  ]}>
                  <Ionicons
                    name={reward.icon}
                    size={18}
                    color={affordable ? theme.success : theme.textSecondary}
                  />
                </View>
                <View style={styles.grow}>
                  <ThemedText type="smallBold">{reward.title}</ThemedText>
                  <ThemedText type="caption" themeColor="textSecondary">
                    {reward.description}
                  </ThemedText>
                </View>
                <View style={[styles.costBadge, { backgroundColor: theme.backgroundSelected }]}>
                  <ThemedText type="caption" style={{ color: theme.primary }}>
                    {reward.costPoints} pts
                  </ThemedText>
                </View>
              </View>

              <ProgressBar
                value={progress}
                tone={affordable ? 'success' : 'primary'}
                height={8}
              />

              <View style={styles.rowBetween}>
                <ThemedText type="caption" themeColor="textSecondary">
                  {quest.points} / {reward.costPoints} points
                </ThemedText>
                <ThemedText
                  type="caption"
                  style={{ color: affordable ? theme.success : theme.textSecondary }}>
                  {affordable ? 'Ready to claim' : `${away} more points to go`}
                </ThemedText>
              </View>

              <Button
                title={affordable ? 'Claim reward' : `Need ${away} more points`}
                variant={affordable ? 'primary' : 'secondary'}
                icon="gift-outline"
                loading={claimingId === reward.id}
                disabled={!affordable || claimingId !== null}
                onPress={() => {
                  void handleClaim(reward.id);
                }}
              />
            </Card>
          );
        })}
      </View>

      {claimHistory.length > 0 ? (
        <View style={styles.section}>
          <ThemedText type="smallBold">Claim history</ThemedText>
          <View style={styles.list}>
            {claimHistory.map((claim) => (
              <Card key={claim.id} style={styles.claimRow}>
                <View style={styles.grow}>
                  <ThemedText type="smallBold">{claim.title}</ThemedText>
                  <ThemedText type="caption" themeColor="textSecondary">
                    {format(parseISO(claim.claimedAt), 'MMM d, yyyy')}
                  </ThemedText>
                </View>
                <ThemedText type="smallBold" style={{ color: theme.danger }}>
                  −{claim.costPoints} pts
                </ThemedText>
              </Card>
            ))}
          </View>
        </View>
      ) : (
        <Card style={styles.cardStack}>
          <ThemedText type="caption" themeColor="textSecondary" style={styles.center}>
            No claims yet. Save up points and claim your first demo perk!
          </ThemedText>
        </Card>
      )}

      <ThemedText type="caption" themeColor="textSecondary" style={styles.center}>
        Demo rewards only — these perks are placeholders and nothing is redeemed for real.
      </ThemedText>
    </Page>
  );
}

const styles = StyleSheet.create({
  header: { gap: 4 },
  cardStack: { gap: Spacing.two },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  grow: { flex: 1 },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.two,
  },
  list: { gap: Spacing.two },
  section: { gap: Spacing.two },
  sectionHeader: { gap: Spacing.one },
  rewardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  rewardIcon: {
    width: 34,
    height: 34,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  costBadge: {
    paddingHorizontal: Spacing.two,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  claimRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  center: { textAlign: 'center' },
});
