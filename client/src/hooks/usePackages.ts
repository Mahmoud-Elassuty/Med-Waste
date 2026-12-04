import { useQuery } from '@tanstack/react-query';
import { getPackages } from '../lib/api';
import { queryKeys } from '../lib/queryKeys';
import { useLocale } from '../lib/i18n/LocaleProvider';
import { localizePackage } from '../lib/i18n/localizeContent';

export function usePackages() {
  const { locale } = useLocale();
  return useQuery({
    queryKey: queryKeys.public.packages,
    queryFn: getPackages,
    select: (plans) => plans.map((plan) => localizePackage(plan, locale)),
  });
}
