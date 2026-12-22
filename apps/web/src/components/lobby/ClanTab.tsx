import { useEffect } from 'react';
import type { UserProfileDTO } from '@manhwa-arena/shared';
import { useClanStore } from '../../store/clanStore';
import { ClanDiscoveryView } from './ClanDiscoveryView';
import { ClanInsideView } from './ClanInsideView';

interface ClanTabProps {
  profile: UserProfileDTO;
}

export function ClanTab({ profile }: ClanTabProps) {
  const clan = useClanStore((s) => s.clan);
  const donationState = useClanStore((s) => s.donationState);
  const isLoading = useClanStore((s) => s.isLoading);
  const hasLoaded = useClanStore((s) => s.hasLoaded);
  const fetchMyClan = useClanStore((s) => s.fetchMyClan);

  useEffect(() => {
    void fetchMyClan();
  }, [fetchMyClan, profile.id]);

  if (isLoading && !hasLoaded) {
    return (
      <div className="h-full flex items-center justify-center text-xs text-neutral-300">
        در حال بارگذاری اطلاعات کلن...
      </div>
    );
  }

  if (!clan) {
    return <ClanDiscoveryView profile={profile} />;
  }

  return (
    <ClanInsideView
      clan={clan}
      profile={profile}
      donationState={donationState}
    />
  );
}
